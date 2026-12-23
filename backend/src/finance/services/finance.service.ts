import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { AuditService } from "../../audit/audit.service";
import { PaymentsService } from "../../payments/payments.service";
import { AuditAction, PaymentStatus } from "@prisma/client";
import { AllocatePaymentDto, CreateRefundDto } from "../dto/payment-allocation.dto";
import { sumNetPayments } from "../ledger";
import { BranchContext, buildBranchWhere } from "../../auth/branch-access";

@Injectable()
export class FinanceService {
  constructor(
    private prisma: PrismaService,
    private auditService: AuditService,
    private paymentsService: PaymentsService
  ) {}

  async allocatePayment(
    dto: AllocatePaymentDto,
    orgId: string,
    userId: string | undefined,
    branchCtx: BranchContext
  ) {
    const allocation = await this.paymentsService.allocatePayment(dto, orgId, branchCtx);
    await this.auditService.log({
      organizationId: orgId,
      userId,
      action: AuditAction.UPDATE,
      entityType: "Invoice",
      entityId: dto.invoiceId,
      after: allocation,
    });
    return allocation;
  }

  refundPayment(
    { paymentId, ...refund }: CreateRefundDto,
    orgId: string,
    userId: string | undefined,
    branchCtx: BranchContext
  ) {
    return this.paymentsService.refundPayment(paymentId, refund, userId, orgId, branchCtx);
  }

  async getSummary(orgId: string, branchId?: string, branchCtx?: BranchContext) {
    const branchWhere = branchCtx
      ? buildBranchWhere(branchCtx, branchId)
      : branchId
        ? { branchId }
        : {};

    // 1. Total Payments (Revenues)
    const paymentsAgg = await this.prisma.payment.aggregate({
      where: {
        organizationId: orgId,
        status: PaymentStatus.PAID,
        deletedAt: null,
        ...branchWhere,
      },
      _count: { id: true },
    });

    // 2. Total Expenses
    const expensesAgg = await this.prisma.expense.aggregate({
      where: {
        organizationId: orgId,
        deletedAt: null,
        ...branchWhere,
      },
      _sum: { amount: true },
      _count: { id: true },
    });

    // 3. Total Invoices & Debt
    const invoicesAgg = await this.prisma.invoice.aggregate({
      where: {
        organizationId: orgId,
        deletedAt: null,
        ...branchWhere,
      },
      _sum: { totalAmount: true, paidAmount: true },
      _count: { id: true },
    });

    // 4. Cashbox Balances
    const cashboxes = await this.prisma.cashbox.findMany({
      where: {
        organizationId: orgId,
        deletedAt: null,
        ...branchWhere,
      },
    });

    const totalRevenue = await sumNetPayments(this.prisma, {
      organizationId: orgId,
      ...branchWhere,
    });
    const totalExpenses = Number(expensesAgg._sum.amount || 0);
    const netProfit = totalRevenue - totalExpenses;
    const totalInvoiced = Number(invoicesAgg._sum.totalAmount || 0);
    const totalInvoicePaid = Number(invoicesAgg._sum.paidAmount || 0);
    const totalOutstandingDebt = Math.max(0, totalInvoiced - totalInvoicePaid);
    const totalCashboxBalance = cashboxes.reduce((sum, c) => sum + Number(c.balance), 0);

    return {
      totalRevenue,
      totalExpenses,
      netProfit,
      totalInvoiced,
      totalInvoicePaid,
      totalOutstandingDebt,
      totalCashboxBalance,
      paymentsCount: paymentsAgg._count.id,
      expensesCount: expensesAgg._count.id,
      invoicesCount: invoicesAgg._count.id,
    };
  }
}
