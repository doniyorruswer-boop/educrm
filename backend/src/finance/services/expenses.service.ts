import { Injectable, NotFoundException, BadRequestException } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { AuditService } from "../../audit/audit.service";
import { CashboxService } from "./cashbox.service";
import {
  AuditAction,
  Expense,
  PaymentMethod,
  PayrollStatus,
  Prisma,
  TransactionType,
} from "@prisma/client";
import {
  CreateExpenseDto,
  UpdateExpenseDto,
  CreateExpenseCategoryDto,
  QueryExpenseDto,
} from "../dto/expense.dto";
import { dateRange } from "../../common/date-range";
import { lockRow, moveCash, recordExpense, Tx } from "../ledger";
import { BranchContext, buildBranchWhere, assertBranchAccess } from "../../auth/branch-access";

@Injectable()
export class ExpensesService {
  constructor(
    private prisma: PrismaService,
    private auditService: AuditService,
    private cashboxService: CashboxService
  ) {}

  // --- Categories ---
  async getCategories(orgId: string) {
    return this.prisma.expenseCategory.findMany({
      where: { organizationId: orgId, deletedAt: null },
      orderBy: { name: "asc" },
    });
  }

  async createCategory(data: CreateExpenseCategoryDto, orgId: string) {
    return this.prisma.expenseCategory.create({
      data: {
        organizationId: orgId,
        name: data.name,
        code: data.code || null,
        color: data.color || "#EF4444",
      },
    });
  }

  // --- Expenses ---
  async findAll(params: QueryExpenseDto & { orgId: string }, branchCtx?: BranchContext) {
    const branchWhere = branchCtx
      ? buildBranchWhere(branchCtx, params.branchId)
      : params.branchId
        ? { branchId: params.branchId }
        : {};
    const cashboxWhere = params.cashboxId ? { cashboxId: params.cashboxId } : {};
    const categoryWhere = params.categoryId ? { categoryId: params.categoryId } : {};

    return this.prisma.expense.findMany({
      where: {
        organizationId: params.orgId,
        deletedAt: null,
        ...branchWhere,
        ...cashboxWhere,
        ...categoryWhere,
        date: dateRange(params.startDate, params.endDate),
      },
      include: {
        category: true,
        cashbox: { select: { id: true, name: true } },
        branch: { select: { id: true, name: true, code: true } },
      },
      orderBy: { date: "desc" },
    });
  }

  async findOne(id: string, orgId: string, branchCtx?: BranchContext) {
    const branchWhere = branchCtx ? buildBranchWhere(branchCtx) : {};
    const expense = await this.prisma.expense.findFirst({
      where: { id, organizationId: orgId, deletedAt: null, ...branchWhere },
      include: { category: true, cashbox: true, branch: true },
    });
    if (!expense)
      throw new NotFoundException("Xarajat topilmadi yoki ushbu filialga kirish huquqi yo'q");
    return expense;
  }

  async create(data: CreateExpenseDto, orgId: string, userId?: string, branchCtx?: BranchContext) {
    const amount = Number(data.amount);

    if (branchCtx) {
      data.branchId = assertBranchAccess(branchCtx, data.branchId);
    }

    if (data.branchId) {
      const branch = await this.prisma.branch.findFirst({
        where: { id: data.branchId, organizationId: orgId, deletedAt: null },
      });
      if (!branch)
        throw new BadRequestException("Filial topilmadi yoki ushbu tashkilotga tegishli emas");
    }

    await this.assertCategory(data.categoryId, orgId);

    let cashboxId = data.cashboxId;
    if (cashboxId) {
      const cb = await this.prisma.cashbox.findFirst({
        where: { id: cashboxId, organizationId: orgId, deletedAt: null },
      });
      if (!cb)
        throw new BadRequestException("Kassa topilmadi yoki ushbu tashkilotga tegishli emas");
      if (data.branchId && cb.branchId && data.branchId !== cb.branchId) {
        throw new BadRequestException("Tanlangan kassa xarajat filialiga tegishli emas");
      }
    } else {
      const defaultCashbox = await this.cashboxService.ensureDefaultCashbox(orgId, data.branchId);
      cashboxId = defaultCashbox.id;
    }

    const expense = await this.prisma.$transaction((tx) =>
      recordExpense(tx, {
        organizationId: orgId,
        branchId: data.branchId || null,
        cashboxId,
        categoryId: data.categoryId || null,
        title: data.title,
        amount,
        date: data.date ? new Date(data.date) : new Date(),
        payee: data.payee || null,
        paymentMethod: data.paymentMethod || PaymentMethod.CASH,
        receiptUrl: data.receiptUrl || null,
        notes: data.notes || null,
      })
    );

    await this.auditService.log({
      organizationId: orgId,
      branchId: data.branchId,
      userId,
      action: AuditAction.CREATE,
      entityType: "Expense",
      entityId: expense.id,
      after: expense,
    });

    return expense;
  }

  async update(
    id: string,
    data: UpdateExpenseDto,
    orgId: string,
    userId?: string,
    branchCtx?: BranchContext
  ) {
    const branchWhere = branchCtx ? buildBranchWhere(branchCtx) : {};
    const existing = await this.prisma.expense.findFirst({
      where: { id, organizationId: orgId, deletedAt: null, ...branchWhere },
    });
    if (!existing)
      throw new NotFoundException("Xarajat topilmadi yoki ushbu filialga kirish huquqi yo'q");

    await this.assertCategory(data.categoryId, orgId);

    const updated = await this.prisma.$transaction(async (tx) => {
      const current = await this.lockExpense(tx, id);
      if (data.amount !== undefined && !current.amount.eq(data.amount)) {
        if (await tx.payroll.count({ where: { expenseId: id } })) {
          throw new BadRequestException(
            "Oylik summasini xarajatdan o'zgartirib bo'lmaydi: xarajatni o'chirib, oylikni qayta to'lang"
          );
        }
        await this.correctCash(tx, current, current.amount.minus(data.amount), "tuzatildi");
      }
      return tx.expense.update({
        where: { id },
        data: { ...data, date: data.date ? new Date(data.date) : undefined },
      });
    });

    await this.auditService.log({
      organizationId: orgId,
      branchId: existing.branchId || undefined,
      userId,
      action: AuditAction.UPDATE,
      entityType: "Expense",
      entityId: id,
      before: existing,
      after: updated,
    });

    return updated;
  }

  async remove(id: string, orgId: string, userId?: string, branchCtx?: BranchContext) {
    const branchWhere = branchCtx ? buildBranchWhere(branchCtx) : {};
    const existing = await this.prisma.expense.findFirst({
      where: { id, organizationId: orgId, deletedAt: null, ...branchWhere },
    });
    if (!existing)
      throw new NotFoundException("Xarajat topilmadi yoki ushbu filialga kirish huquqi yo'q");

    const deleted = await this.prisma.$transaction(async (tx) => {
      const current = await this.lockExpense(tx, id);
      await this.correctCash(tx, current, current.amount, "bekor qilindi");
      await tx.payroll.updateMany({
        where: { expenseId: id },
        data: { status: PayrollStatus.CANCELLED },
      });
      return tx.expense.update({ where: { id }, data: { deletedAt: new Date() } });
    });

    await this.auditService.log({
      organizationId: orgId,
      branchId: existing.branchId || undefined,
      userId,
      action: AuditAction.DELETE,
      entityType: "Expense",
      entityId: id,
      before: existing,
      after: deleted,
    });

    return deleted;
  }

  private async assertCategory(id: string | undefined, orgId: string) {
    if (!id) return;
    const category = await this.prisma.expenseCategory.findFirst({
      where: { id, organizationId: orgId, deletedAt: null },
    });
    if (!category)
      throw new BadRequestException("Kategoriya topilmadi yoki ushbu tashkilotga tegishli emas");
  }

  private async lockExpense(tx: Tx, id: string) {
    await lockRow(tx, "Expense", id);
    const expense = await tx.expense.findUniqueOrThrow({ where: { id } });
    if (expense.deletedAt) throw new NotFoundException("Xarajat allaqachon o'chirilgan");
    return expense;
  }

  private async correctCash(tx: Tx, expense: Expense, amount: Prisma.Decimal, what: string) {
    // Old payroll expenses were saved without a cashbox, so there is nothing to correct for them.
    if (!expense.cashboxId) return;
    await moveCash(tx, expense.cashboxId, {
      organizationId: expense.organizationId,
      branchId: expense.branchId,
      expenseId: expense.id,
      type: TransactionType.EXPENSE,
      amount,
      description: `Xarajat ${what}: ${expense.title}`,
    });
  }
}
