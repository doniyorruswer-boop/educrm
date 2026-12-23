import { BadRequestException } from "@nestjs/common";
import {
  Invoice,
  InvoiceStatus,
  Payment,
  PaymentStatus,
  Prisma,
  TransactionType,
} from "@prisma/client";

export type Tx = Prisma.TransactionClient;
type Decimal = Prisma.Decimal;

/** Makes simultaneous requests about one row wait for each other until the transaction ends. */
export function lockRow(
  tx: Tx,
  table: "Payment" | "Invoice" | "Expense" | "Employee" | "Group" | "Lead",
  id: string
) {
  return tx.$queryRaw`SELECT id FROM ${Prisma.raw(`"${table}"`)} WHERE id = ${id} FOR UPDATE`;
}

/** The only way to change a cashbox balance: the ledger row is written together with it. */
export async function moveCash(
  tx: Tx,
  cashboxId: string,
  entry: Omit<Prisma.TransactionUncheckedCreateInput, "cashboxId" | "balanceAfter">
) {
  const cashbox = await tx.cashbox.update({
    where: { id: cashboxId },
    data: { balance: { increment: entry.amount } },
  });
  await tx.transaction.create({ data: { ...entry, cashboxId, balanceAfter: cashbox.balance } });
}

const PAYMENT_INCLUDE = {
  student: true,
  customer: true,
  contract: true,
  cashbox: true,
  receivedBy: { select: { id: true, firstName: true, lastName: true } },
} satisfies Prisma.PaymentInclude;

/** Takes money in: payment, student balance, invoice and cashbox change together. */
export async function recordPayment(
  tx: Tx,
  data: Prisma.PaymentUncheckedCreateInput & { cashboxId: string },
  invoiceId?: string
) {
  const payment = await tx.payment.create({
    data: { ...data, status: PaymentStatus.PAID },
    include: PAYMENT_INCLUDE,
  });
  if (data.studentId) {
    await tx.student.update({
      where: { id: data.studentId },
      data: { balance: { increment: data.amount } },
    });
  }
  if (invoiceId) {
    const { invoice, debt } = await lockPayableInvoice(tx, invoiceId, payment);
    await allocate(tx, payment.id, invoice.id, Prisma.Decimal.min(payment.amount, debt));
  }
  const payer = payment.student || payment.customer;
  const about = data.notes || (payer ? `${payer.firstName} ${payer.lastName}` : "Mijoz to'lovi");
  await moveCash(tx, data.cashboxId, {
    organizationId: data.organizationId,
    branchId: data.branchId,
    paymentId: payment.id,
    type: TransactionType.INCOME,
    amount: data.amount,
    date: data.paymentDate,
    description: `Kirim to'lovi (${data.receiptNumber}): ${about}`,
  });
  return payment;
}

/** Locks a paid payment and tells how much of it has not been given back yet. */
export async function lockPaidPayment(tx: Tx, id: string) {
  await lockRow(tx, "Payment", id);
  const payment = await tx.payment.findUniqueOrThrow({ where: { id } });
  if (payment.status !== PaymentStatus.PAID) {
    throw new BadRequestException("Ushbu to'lov allaqachon bekor qilingan yoki qaytarilgan");
  }
  const { _sum } = await tx.transaction.aggregate({
    where: { paymentId: id, type: TransactionType.REFUND },
    _sum: { amount: true },
  });
  return { payment, left: payment.amount.plus(_sum.amount || 0) };
}

/** Gives money back: student balance, invoices and cashbox change together. */
export async function giveBack(
  tx: Tx,
  { payment, left }: { payment: Payment; left: Decimal },
  amount: Decimal,
  to: { cashboxId: string | null; description: string; refundId?: string }
) {
  if (payment.studentId) {
    await tx.student.update({
      where: { id: payment.studentId },
      data: { balance: { decrement: amount } },
    });
  }
  await releaseAllocations(tx, payment.id, left.minus(amount));
  if (to.cashboxId) {
    await moveCash(tx, to.cashboxId, {
      organizationId: payment.organizationId,
      branchId: payment.branchId,
      paymentId: payment.id,
      refundId: to.refundId,
      type: TransactionType.REFUND,
      amount: amount.negated(),
      description: to.description,
    });
  }
}

/** Locks an invoice this payer may pay and tells how much of it is unpaid. */
export async function lockPayableInvoice(tx: Tx, invoiceId: string, payment: Payment) {
  await lockRow(tx, "Invoice", invoiceId);
  const invoice = await tx.invoice.findFirst({
    where: { id: invoiceId, organizationId: payment.organizationId, deletedAt: null },
  });
  if (!invoice) {
    throw new BadRequestException("Invoys topilmadi yoki ushbu tashkilotga tegishli emas");
  }
  if (payment.branchId && invoice.branchId && payment.branchId !== invoice.branchId) {
    throw new BadRequestException("Tanlangan hisob-faktura to'lov filialiga tegishli emas");
  }
  const owners = [invoice.studentId, invoice.customerId].filter(Boolean);
  if (owners.length && !owners.some((o) => o === payment.studentId || o === payment.customerId)) {
    throw new BadRequestException("Hisob-faktura boshqa to'lovchiga tegishli");
  }
  const debt = invoice.totalAmount.minus(invoice.paidAmount);
  if (invoice.status === InvoiceStatus.CANCELLED || debt.lte(0)) {
    throw new BadRequestException("Hisob-faktura to'langan yoki bekor qilingan");
  }
  return { invoice, debt };
}

export async function allocate(tx: Tx, paymentId: string, invoiceId: string, amount: Decimal) {
  const allocation = await tx.paymentAllocation.create({ data: { paymentId, invoiceId, amount } });
  await addToPaidAmount(tx, invoiceId, amount);
  return allocation;
}

/** Takes a payment off its invoices, newest first, until no more than `keep` stays allocated. */
async function releaseAllocations(tx: Tx, paymentId: string, keep: Decimal) {
  const allocations = await tx.paymentAllocation.findMany({
    where: { paymentId },
    orderBy: { allocatedAt: "desc" },
  });
  let excess = allocations.reduce((sum, a) => sum.plus(a.amount), keep.negated());
  for (const { id, invoiceId, amount } of allocations) {
    if (excess.lte(0)) return;
    const cut = Prisma.Decimal.min(excess, amount);
    if (cut.eq(amount)) await tx.paymentAllocation.delete({ where: { id } });
    else await tx.paymentAllocation.update({ where: { id }, data: { amount: { decrement: cut } } });
    await addToPaidAmount(tx, invoiceId, cut.negated());
    excess = excess.minus(cut);
  }
}

async function addToPaidAmount(tx: Tx, id: string, amount: Decimal) {
  const invoice = await tx.invoice.update({
    where: { id },
    data: { paidAmount: { increment: amount } },
  });
  if (invoice.status === InvoiceStatus.CANCELLED) return;
  await tx.invoice.update({ where: { id }, data: { status: statusByPaidAmount(invoice) } });
}

export function statusByPaidAmount(invoice: Pick<Invoice, "paidAmount" | "totalAmount">) {
  if (invoice.paidAmount.lte(0)) return InvoiceStatus.ISSUED;
  return invoice.paidAmount.gte(invoice.totalAmount)
    ? InvoiceStatus.PAID
    : InvoiceStatus.PARTIALLY_PAID;
}

/** Pays money out: the expense and the cashbox change together. */
export async function recordExpense(
  tx: Tx,
  data: Prisma.ExpenseUncheckedCreateInput & { cashboxId: string }
) {
  const expense = await tx.expense.create({
    data,
    include: { category: true, cashbox: true },
  });
  await moveCash(tx, data.cashboxId, {
    organizationId: data.organizationId,
    branchId: data.branchId,
    expenseId: expense.id,
    type: TransactionType.EXPENSE,
    amount: -Number(data.amount),
    date: expense.date,
    description: `Xarajat: ${expense.title}`,
  });
  return expense;
}

/** Income of the matching payments without voided ones and without the refunded part. */
export async function sumNetPayments(
  client: Pick<Tx, "payment" | "transaction">,
  where: Prisma.PaymentWhereInput
) {
  const paid = { ...where, status: PaymentStatus.PAID, deletedAt: null };
  const [income, refunds] = await Promise.all([
    client.payment.aggregate({ where: paid, _sum: { amount: true } }),
    client.transaction.aggregate({
      where: { type: TransactionType.REFUND, payment: paid },
      _sum: { amount: true },
    }),
  ]);
  return Number(income._sum.amount || 0) + Number(refunds._sum.amount || 0);
}
