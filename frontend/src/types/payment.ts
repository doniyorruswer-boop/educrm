/**
 * Payment and Transaction DTOs and interfaces
 */

export type TransactionMethod =
  "CASH" | "UZUM" | "CLICK" | "PAYME" | "CARD" | "BANK_TRANSFER" | string;
export type TransactionStatus = "PAID" | "PENDING" | "VOID" | "REFUNDED" | string;

export interface CreatePaymentDto {
  studentId: string;
  amount: number;
  method: string;
  notes?: string;
}

export interface PaymentSummaryDto {
  totalRevenue: number;
  totalTransactions: number;
  todayRevenue: number;
  monthRevenue: number;
  cashRevenue: number;
  cardRevenue: number;
}

interface PersonName {
  firstName: string;
  lastName: string;
}

export interface PaymentRecord {
  id: string;
  amount: string | number;
  method: TransactionMethod;
  status: TransactionStatus;
  paymentDate: string;
  receiptNumber: string | null;
  student?: (PersonName & { id: string; enrollments?: { group: { name: string } }[] }) | null;
  customer?: PersonName | null;
  receivedBy?: PersonName | null;
  cashbox?: { name: string } | null;
}

export interface PaymentRow {
  id: string;
  date: string;
  day: number;
  studentId: string;
  studentName: string;
  className: string;
  amount: number;
  method: TransactionMethod;
  receiptNumber: string;
  cashier: string;
}

export interface PaymentMonth {
  key: string;
  name: string;
  year: string;
  plan: number;
  fact: number;
  percent: number;
}

export interface PaymentClass {
  id: string;
  name: string;
  courseName: string;
  teacherName: string;
  studentsCount: number;
  plan: number;
  fact: number;
  debt: number;
  percent: number;
}

export interface PaymentDebtor {
  studentId: string;
  studentName: string;
  className: string;
  debtAmount: number;
  parentName: string | null;
  parentPhone: string;
}

export interface PaymentMonthStats {
  totalDebt: number;
  months: PaymentMonth[];
  classes: PaymentClass[];
  debtors: PaymentDebtor[];
}
