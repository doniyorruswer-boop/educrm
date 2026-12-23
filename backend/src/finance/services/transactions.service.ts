import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../prisma/prisma.service";
import { BranchContext, buildBranchWhere } from "../../auth/branch-access";
import { dateRange } from "../../common/date-range";
import { QueryTransactionDto } from "../dto/transaction.dto";

@Injectable()
export class TransactionsService {
  constructor(private prisma: PrismaService) {}

  async findAll(params: QueryTransactionDto & { orgId: string }, branchCtx: BranchContext) {
    const branchWhere = buildBranchWhere(branchCtx, params.branchId);
    const cashboxWhere = params?.cashboxId ? { cashboxId: params.cashboxId } : {};
    const typeWhere = params?.type ? { type: params.type } : {};

    return this.prisma.transaction.findMany({
      where: {
        organizationId: params.orgId,
        ...branchWhere,
        ...cashboxWhere,
        ...typeWhere,
        date: dateRange(params.startDate, params.endDate),
      },
      include: {
        cashbox: { select: { id: true, name: true, currency: true } },
        payment: { select: { id: true, receiptNumber: true, amount: true, method: true } },
        expense: { select: { id: true, title: true, amount: true } },
        refund: { select: { id: true, reason: true, amount: true } },
      },
      orderBy: { date: "desc" },
    });
  }
}
