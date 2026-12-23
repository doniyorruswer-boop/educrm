import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
  Optional,
} from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { AuditService } from "../audit/audit.service";
import { WorkflowService } from "../workflow/workflow.service";
import { CashboxService } from "../finance/services/cashbox.service";
import { AllocatePaymentDto } from "../finance/dto/payment-allocation.dto";
import {
  allocate,
  giveBack,
  lockPaidPayment,
  lockPayableInvoice,
  recordPayment,
  sumNetPayments,
  Tx,
} from "../finance/ledger";
import { dateRange } from "../common/date-range";
import {
  PaymentMethod,
  PaymentCategory,
  PaymentStatus,
  Payment,
  AuditAction,
  Prisma,
} from "@prisma/client";
import { BranchContext, buildBranchWhere, assertBranchAccess } from "../auth/branch-access";
import { CreatePaymentDto, RefundPaymentDto, UpdatePaymentDto } from "./dto/payment.dto";

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private prisma: PrismaService,
    private auditService: AuditService,
    private cashboxService: CashboxService,
    @Optional() private workflowService?: WorkflowService
  ) {}

  async findAll(
    query: {
      studentId?: string;
      customerId?: string;
      method?: PaymentMethod;
      category?: PaymentCategory;
      cashboxId?: string;
      dateFrom?: string;
      dateTo?: string;
      orgId: string;
      branchId?: string;
      page?: number;
      limit?: number;
    },
    branchCtx?: BranchContext
  ) {
    const page = query.page ? Number(query.page) : 1;
    const limit = query.limit ? Math.min(Number(query.limit), 100) : 50;
    const skip = (page - 1) * limit;

    const branchFilter = branchCtx
      ? buildBranchWhere(branchCtx, query.branchId)
      : query.branchId
        ? { branchId: query.branchId }
        : {};

    const where: Prisma.PaymentWhereInput = {
      organizationId: query.orgId,
      studentId: query.studentId,
      customerId: query.customerId,
      method: query.method,
      category: query.category,
      cashboxId: query.cashboxId,
      paymentDate: dateRange(query.dateFrom, query.dateTo),
      ...branchFilter,
    };

    const [payments, total] = await Promise.all([
      this.prisma.payment.findMany({
        where,
        skip,
        take: limit,
        include: {
          organization: { select: { id: true, name: true, slug: true, businessType: true } },
          student: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              phone: true,
              enrollments: {
                where: { isActive: true },
                take: 1,
                select: { group: { select: { name: true } } },
              },
            },
          },
          customer: {
            select: { id: true, firstName: true, lastName: true, phone: true },
          },
          cashbox: {
            select: { id: true, name: true, currency: true },
          },
          allocations: {
            include: { invoice: true },
          },
          receivedBy: {
            select: { id: true, firstName: true, lastName: true },
          },
        },
        orderBy: { paymentDate: "desc" },
      }),
      this.prisma.payment.count({ where }),
    ]);

    return {
      items: payments,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string, orgId: string, branchCtx?: BranchContext) {
    const branchFilter = branchCtx ? buildBranchWhere(branchCtx) : {};
    const payment = await this.prisma.payment.findFirst({
      where: { id, organizationId: orgId, ...branchFilter },
      include: {
        student: true,
        customer: true,
        cashbox: true,
        allocations: {
          include: { invoice: true },
        },
        receivedBy: {
          select: { id: true, firstName: true, lastName: true, phone: true },
        },
      },
    });
    if (!payment) throw new NotFoundException("To'lov topilmadi");
    return payment;
  }

  async create(
    data: CreatePaymentDto & { receivedById?: string },
    orgId: string,
    userId?: string,
    branchCtx?: BranchContext
  ) {
    const branchId = await this.resolveBranch(data, orgId, branchCtx);
    const [cashboxId] = await Promise.all([
      this.resolveCashbox(data.cashboxId, orgId, branchId),
      this.assertContract(data, orgId),
    ]);
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, "");

    const payment = await this.prisma.$transaction((tx) =>
      recordPayment(
        tx,
        {
          organizationId: orgId,
          branchId: branchId || null,
          studentId: data.studentId || null,
          customerId: data.customerId || null,
          contractId: data.contractId || null,
          cashboxId,
          receiptNumber: `RCP-${today}-${Math.floor(100000 + Math.random() * 900000)}`,
          amount: Number(data.amount),
          method: data.method,
          category: data.category,
          paymentDate: data.paymentDate ? new Date(data.paymentDate) : undefined,
          notes: data.notes,
          receivedById: data.receivedById || null,
        },
        data.invoiceId
      )
    );

    await this.auditService.log({
      organizationId: orgId,
      branchId,
      userId,
      action: AuditAction.PAYMENT,
      entityType: "Payment",
      entityId: payment.id,
      after: payment,
    });
    await this.announce(payment, orgId);

    return payment;
  }

  /** The payer must belong to this tenant, and a student's payment stays in the student's branch. */
  private async resolveBranch(data: CreatePaymentDto, orgId: string, branchCtx?: BranchContext) {
    const own = (id: string) => ({ where: { id, organizationId: orgId, deletedAt: null } });
    const student = data.studentId
      ? await this.prisma.student.findFirst(own(data.studentId))
      : undefined;
    if (student === null)
      throw new BadRequestException("Talaba topilmadi yoki ushbu tashkilotga tegishli emas");
    const customer = data.customerId
      ? await this.prisma.customer.findFirst(own(data.customerId))
      : undefined;
    if (customer === null)
      throw new BadRequestException("Mijoz topilmadi yoki ushbu tashkilotga tegishli emas");

    const wanted = data.branchId || student?.branchId || customer?.branchId || undefined;
    const branchId = branchCtx ? assertBranchAccess(branchCtx, wanted) : wanted;
    if (student?.branchId && branchId && student.branchId !== branchId) {
      throw new BadRequestException("To'lov filiali o'quvchining filiali bilan mos kelmadi");
    }
    return branchId;
  }

  private async assertContract({ contractId, studentId }: CreatePaymentDto, orgId: string) {
    if (!contractId) return;
    const contract = await this.prisma.contract.findFirst({
      where: { id: contractId, organizationId: orgId },
    });
    if (!contract)
      throw new BadRequestException("Shartnoma topilmadi yoki ushbu tashkilotga tegishli emas");
    if (studentId && contract.studentId !== studentId) {
      throw new BadRequestException("Tanlangan shartnoma ushbu o'quvchiga tegishli emas");
    }
  }

  private async resolveCashbox(id: string | undefined, orgId: string, branchId?: string | null) {
    if (!id) {
      return (await this.cashboxService.ensureDefaultCashbox(orgId, branchId || undefined)).id;
    }
    const cashbox = await this.prisma.cashbox.findFirst({
      where: { id, organizationId: orgId, deletedAt: null },
    });
    if (!cashbox)
      throw new BadRequestException("Kassa topilmadi yoki ushbu tashkilotga tegishli emas");
    if (branchId && cashbox.branchId && branchId !== cashbox.branchId) {
      throw new BadRequestException("Tanlangan kassa to'lov filialiga tegishli emas");
    }
    return cashbox.id;
  }

  private async announce(payment: Payment, orgId: string) {
    try {
      const { id, amount, studentId, customerId, receiptNumber, method, branchId } = payment;
      await this.workflowService?.processEvent(
        "payment.created",
        { id, amount, studentId, customerId, receiptNumber, method, branchId },
        orgId
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.warn(`Workflow execution failed for payment.created: ${msg}`);
    }
  }

  async update(
    id: string,
    data: UpdatePaymentDto,
    orgId: string,
    userId?: string,
    branchCtx?: BranchContext
  ) {
    const branchWhere = branchCtx ? buildBranchWhere(branchCtx) : {};
    const oldPayment = await this.prisma.payment.findFirst({
      where: { id, organizationId: orgId, ...branchWhere },
    });
    if (!oldPayment)
      throw new NotFoundException("To'lov topilmadi yoki ushbu filialga kirish huquqi yo'q");

    if (oldPayment.status !== PaymentStatus.PAID) {
      throw new BadRequestException("Bekor qilingan yoki qaytarilgan to'lovni tahrirlab bo'lmaydi");
    }

    const updatedPayment = await this.prisma.payment.update({
      where: { id },
      data: {
        method: data.method,
        category: data.category,
        notes: data.notes,
      },
    });

    await this.auditService.log({
      organizationId: orgId,
      branchId: oldPayment.branchId || undefined,
      userId,
      action: AuditAction.UPDATE,
      entityType: "Payment",
      entityId: id,
      before: oldPayment,
      after: updatedPayment,
    });

    return updatedPayment;
  }

  async voidPayment(
    id: string,
    reason: string | undefined,
    userId: string | undefined,
    orgId: string,
    branchCtx?: BranchContext
  ) {
    const before = await this.findOwn(id, orgId, branchCtx);

    const voided = await this.prisma.$transaction(async (tx) => {
      const locked = await lockPaidPayment(tx, id);
      await giveBack(tx, locked, locked.left, {
        cashboxId: before.cashboxId,
        description: `To'lov bekor qilindi (Void): ${reason || "Administrator tomonidan"}`,
      });
      return tx.payment.update({
        where: { id },
        data: {
          status: PaymentStatus.VOIDED,
          voidedAt: new Date(),
          voidReason: reason || "Administrator tomonidan bekor qilindi",
        },
      });
    });

    await this.auditService.log({
      organizationId: orgId,
      branchId: before.branchId || undefined,
      userId,
      action: AuditAction.VOID,
      entityType: "Payment",
      entityId: id,
      before,
      after: voided,
    });

    return voided;
  }

  async refundPayment(
    id: string,
    dto: RefundPaymentDto = {},
    userId: string | undefined,
    orgId: string,
    branchCtx?: BranchContext
  ) {
    const before = await this.findOwn(id, orgId, branchCtx);
    const cashboxId = await this.resolveCashbox(
      dto.cashboxId || before.cashboxId || undefined,
      orgId,
      before.branchId
    );
    const reason = dto.reason || "Mijoz talabiga ko'ra qaytarildi";
    const refunded = await this.prisma.$transaction((tx) =>
      this.refundInside(tx, id, reason, cashboxId, dto.amount)
    );

    await this.auditService.log({
      organizationId: orgId,
      branchId: before.branchId || undefined,
      userId,
      action: AuditAction.REFUND,
      entityType: "Payment",
      entityId: id,
      before,
      after: refunded,
    });

    return refunded;
  }

  private async refundInside(
    tx: Tx,
    id: string,
    reason: string,
    cashboxId: string,
    requested?: number
  ) {
    const locked = await lockPaidPayment(tx, id);
    const { payment, left } = locked;
    const amount = requested ? new Prisma.Decimal(requested) : left;
    if (amount.gt(left)) {
      throw new BadRequestException(`Bu to'lovdan ko'pi bilan ${left} so'm qaytarish mumkin`);
    }
    const { organizationId, branchId } = payment;
    const refund = await tx.refundRecord.create({
      data: { organizationId, branchId, cashboxId, paymentId: id, amount, reason },
    });
    await giveBack(tx, locked, amount, {
      cashboxId,
      refundId: refund.id,
      description: `Pul qaytarildi (Refund ${amount} UZS): ${reason}`,
    });
    return tx.payment.update({
      where: { id },
      data: {
        status: amount.eq(left) ? PaymentStatus.REFUNDED : PaymentStatus.PAID,
        refundedAt: new Date(),
        refundReason: reason,
      },
    });
  }

  /** Uses an already received payment to pay an invoice. */
  async allocatePayment(dto: AllocatePaymentDto, orgId: string, branchCtx: BranchContext) {
    await this.findOwn(dto.paymentId, orgId, branchCtx);
    return this.prisma.$transaction(async (tx) => {
      const { payment, left } = await lockPaidPayment(tx, dto.paymentId);
      const { _sum } = await tx.paymentAllocation.aggregate({
        where: { paymentId: payment.id },
        _sum: { amount: true },
      });
      const { invoice, debt } = await lockPayableInvoice(tx, dto.invoiceId, payment);
      const available = Prisma.Decimal.min(left.minus(_sum.amount || 0), debt);
      if (available.lt(dto.amount)) {
        throw new BadRequestException(`Ko'pi bilan ${available} so'm taqsimlash mumkin`);
      }
      return allocate(tx, payment.id, invoice.id, new Prisma.Decimal(dto.amount));
    });
  }

  private async findOwn(id: string, orgId: string, branchCtx?: BranchContext) {
    const payment = await this.prisma.payment.findFirst({
      where: { id, organizationId: orgId, ...(branchCtx ? buildBranchWhere(branchCtx) : {}) },
      include: { allocations: true },
    });
    if (!payment)
      throw new NotFoundException("To'lov topilmadi yoki ushbu filialga kirish huquqi yo'q");
    return payment;
  }

  async delete(id: string, orgId: string, userId?: string, branchCtx?: BranchContext) {
    return this.voidPayment(id, "O'chirish amali orqali bekor qilindi", userId, orgId, branchCtx);
  }

  async getFinancialSummary(orgId: string, branchCtx?: BranchContext) {
    const own = { organizationId: orgId, ...(branchCtx ? buildBranchWhere(branchCtx) : {}) };
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const inDebt = { ...own, deletedAt: null, balance: { lt: 0 } };

    const [totalIncome, monthlyIncome, debtorsCount, debtors, cashboxes] = await Promise.all([
      sumNetPayments(this.prisma, own),
      sumNetPayments(this.prisma, { ...own, paymentDate: { gte: startOfMonth } }),
      this.prisma.student.count({ where: inDebt }),
      this.prisma.student.findMany({
        where: inDebt,
        select: { id: true, firstName: true, lastName: true, phone: true, balance: true },
        orderBy: { balance: "asc" },
        take: 10,
      }),
      this.prisma.cashbox.findMany({
        where: { ...own, deletedAt: null },
        select: { id: true, name: true, balance: true, currency: true },
      }),
    ]);

    return { totalIncome, monthlyIncome, debtorsCount, debtors, cashboxes };
  }
}
