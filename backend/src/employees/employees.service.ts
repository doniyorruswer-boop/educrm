import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import {
  CreateEmployeeDto,
  UpdateEmployeeDto,
  QueryEmployeeDto,
  CreatePayrollDto,
} from "./dto/employee.dto";
import {
  Employee,
  EmployeeStatus,
  PaymentMethod,
  PayrollStatus,
  Prisma,
  SalaryType,
} from "@prisma/client";
import { CashboxService } from "../finance/services/cashbox.service";
import { lockRow, recordExpense, Tx } from "../finance/ledger";

@Injectable()
export class EmployeesService {
  constructor(
    private prisma: PrismaService,
    private cashboxService: CashboxService
  ) {}

  async create(dto: CreateEmployeeDto, orgId: string) {
    if (dto.userId) {
      const user = await this.prisma.user.findFirst({
        where: { id: dto.userId, organizationId: orgId },
      });
      if (!user) {
        throw new BadRequestException(
          "Foydalanuvchi topilmadi yoki ushbu tashkilotga tegishli emas"
        );
      }
    }
    return this.prisma.employee.create({
      data: {
        organizationId: orgId,
        branchId: dto.branchId,
        userId: dto.userId,
        firstName: dto.firstName,
        lastName: dto.lastName,
        phone: dto.phone,
        email: dto.email,
        position: dto.position,
        department: dto.department,
        employmentType: dto.employmentType,
        salaryType: dto.salaryType,
        baseSalary: dto.baseSalary || 0,
        notes: dto.notes,
      },
      include: {
        branch: { select: { id: true, name: true } },
        user: { select: { id: true, role: true, phone: true } },
      },
    });
  }

  async findAll(query: QueryEmployeeDto, orgId: string) {
    const where: Prisma.EmployeeWhereInput = {
      organizationId: orgId,
    };

    if (query.branchId) {
      where.branchId = query.branchId;
    }

    if (query.status) {
      where.status = query.status;
    }

    if (query.search) {
      where.OR = [
        { firstName: { contains: query.search, mode: "insensitive" } },
        { lastName: { contains: query.search, mode: "insensitive" } },
        { phone: { contains: query.search } },
        { position: { contains: query.search, mode: "insensitive" } },
      ];
    }

    return this.prisma.employee.findMany({
      where,
      include: {
        branch: { select: { id: true, name: true } },
        user: { select: { id: true, role: true, phone: true } },
        _count: {
          select: { payrolls: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async findOne(id: string, orgId: string) {
    const employee = await this.prisma.employee.findFirst({
      where: { id, organizationId: orgId },
      include: {
        branch: { select: { id: true, name: true } },
        user: { select: { id: true, role: true, phone: true, email: true } },
        payrolls: {
          orderBy: { createdAt: "desc" },
          take: 12,
        },
      },
    });

    if (!employee) {
      throw new NotFoundException("Xodim topilmadi");
    }

    return employee;
  }

  async update(id: string, dto: UpdateEmployeeDto, orgId: string) {
    await this.findOne(id, orgId);

    return this.prisma.employee.update({
      where: { id },
      data: {
        firstName: dto.firstName,
        lastName: dto.lastName,
        phone: dto.phone,
        email: dto.email,
        position: dto.position,
        department: dto.department,
        employmentType: dto.employmentType,
        salaryType: dto.salaryType,
        baseSalary: dto.baseSalary,
        status: dto.status,
        branchId: dto.branchId,
        notes: dto.notes,
      },
      include: {
        branch: { select: { id: true, name: true } },
      },
    });
  }

  async remove(id: string, orgId: string) {
    await this.findOne(id, orgId);
    const where = { employeeId: id };
    const [payrolls, attendances] = await Promise.all([
      this.prisma.payroll.count({ where }),
      this.prisma.staffAttendance.count({ where }),
    ]);
    // Deleting the row would delete the paid salaries and attendance with it.
    if (payrolls + attendances > 0) {
      return this.prisma.employee.update({
        where: { id },
        data: { status: EmployeeStatus.TERMINATED, terminationDate: new Date() },
      });
    }
    return this.prisma.employee.delete({ where: { id } });
  }

  // --- PAYROLL MANAGEMENT ---

  async createPayroll(dto: CreatePayrollDto, orgId: string) {
    const employee = await this.findOne(dto.employeeId, orgId);
    const branchId = dto.branchId || employee.branchId;
    const cashbox = await this.cashboxService.ensureDefaultCashbox(orgId, branchId || undefined);

    const baseAmount = Number(dto.baseAmount);
    const bonusAmount = Number(dto.bonusAmount || 0);
    const deductionAmount = Number(dto.deductionAmount || 0);
    const netAmount = Math.max(0, baseAmount + bonusAmount - deductionAmount);
    const amounts = { baseAmount, bonusAmount, deductionAmount, netAmount };

    // Salary, expense and cashbox are saved together or not at all.
    return this.prisma.$transaction(async (tx) => {
      await this.assertNotPaidTwice(tx, employee, dto.period, baseAmount);
      const paidVia = dto.paidVia || PaymentMethod.CASH;
      const expense = await recordExpense(tx, {
        organizationId: orgId,
        branchId,
        cashboxId: cashbox.id,
        categoryId: await this.salaryCategoryId(tx, orgId),
        title: `Ish haqi: ${employee.firstName} ${employee.lastName} (${dto.period})`,
        amount: netAmount,
        payee: `${employee.firstName} ${employee.lastName}`,
        paymentMethod: paidVia,
        notes: `Oylik maosh. Asosiy: ${baseAmount}, Bonus: ${bonusAmount}, Ushlab qolish: ${deductionAmount}`,
      });
      return tx.payroll.create({
        data: {
          ...amounts,
          organizationId: orgId,
          branchId,
          employeeId: dto.employeeId,
          period: dto.period,
          status: PayrollStatus.PAID,
          paidVia,
          paymentDate: new Date(),
          expenseId: expense.id,
          notes: dto.notes,
        },
        include: {
          employee: { select: { firstName: true, lastName: true, position: true } },
        },
      });
    });
  }

  /** A fixed salary may be paid in parts, but all parts of a month cannot exceed it. */
  private async assertNotPaidTwice(
    tx: Tx,
    { id, salaryType, baseSalary }: Employee,
    period: string,
    amount: number
  ) {
    await lockRow(tx, "Employee", id);
    if (salaryType !== SalaryType.FIXED) return;
    const paid = await tx.payroll.aggregate({
      where: { employeeId: id, period, status: { not: PayrollStatus.CANCELLED } },
      _sum: { baseAmount: true },
      _count: true,
    });
    if (paid._count > 0 && Number(paid._sum.baseAmount || 0) + amount > Number(baseSalary)) {
      throw new ConflictException("Bu oy uchun oylik allaqachon to'langan");
    }
  }

  private async salaryCategoryId(tx: Tx, organizationId: string) {
    const category = { organizationId, name: "Ish haqi va Oylik" };
    const existing = await tx.expenseCategory.findFirst({ where: category });
    return (
      existing || (await tx.expenseCategory.create({ data: { ...category, code: "SALARY" } }))
    ).id;
  }

  async getEmployeePayrolls(employeeId: string, orgId: string) {
    await this.findOne(employeeId, orgId);

    return this.prisma.payroll.findMany({
      where: { employeeId, organizationId: orgId },
      orderBy: { createdAt: "desc" },
      include: {
        expense: { select: { id: true, amount: true, paymentMethod: true } },
      },
    });
  }

  async getPayrollSummary(period: string, orgId: string) {
    const payrolls = await this.prisma.payroll.findMany({
      where: { period, organizationId: orgId, status: { not: PayrollStatus.CANCELLED } },
      include: {
        employee: { select: { firstName: true, lastName: true, position: true, department: true } },
      },
    });

    const totalBase = payrolls.reduce((sum, p) => sum + Number(p.baseAmount), 0);
    const totalBonus = payrolls.reduce((sum, p) => sum + Number(p.bonusAmount), 0);
    const totalDeductions = payrolls.reduce((sum, p) => sum + Number(p.deductionAmount), 0);
    const totalNet = payrolls.reduce((sum, p) => sum + Number(p.netAmount), 0);

    return {
      period,
      employeeCount: payrolls.length,
      totalBase,
      totalBonus,
      totalDeductions,
      totalNet,
      payrolls,
    };
  }
}
