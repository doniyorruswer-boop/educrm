import { computed, onMounted, ref } from "vue";

import { dashboardApi, paymentsApi } from "@/api/services";
import { getActivePaymentMethods } from "@/config/paymentMethods";
import type { PaymentMonth, PaymentMonthStats, PaymentRecord, PaymentRow } from "@/types/payment";
import { fetchAllPages } from "@/utils/fetch-all-pages";

// O'quv yili avgustdan mayigacha: avgust-dekabr birinchi yilda, qolgani ikkinchisida
const MONTHS: Record<string, { number: number; name: string }> = {
  Avg: { number: 8, name: "Avgust" },
  Sen: { number: 9, name: "Sentabr" },
  Okt: { number: 10, name: "Oktabr" },
  Noy: { number: 11, name: "Noyabr" },
  Dek: { number: 12, name: "Dekabr" },
  Yan: { number: 1, name: "Yanvar" },
  Fev: { number: 2, name: "Fevral" },
  Mar: { number: 3, name: "Mart" },
  Apr: { number: 4, name: "Aprel" },
  May: { number: 5, name: "May" },
};

const DATE_FORMAT: Intl.DateTimeFormatOptions = {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
};

function currentAcademicYear(now = new Date()): string {
  const start = now.getMonth() >= 7 ? now.getFullYear() : now.getFullYear() - 1;
  return `${start}-${start + 1}`;
}

function monthPeriod(key: string, academicYear: string): { dateFrom: string; dateTo: string } {
  const [first, second] = academicYear.split("-").map(Number);
  const month = MONTHS[key].number;
  const year = month >= 8 ? first : second;
  const prefix = `${year}-${String(month).padStart(2, "0")}`;
  return { dateFrom: `${prefix}-01`, dateTo: `${prefix}-${new Date(year, month, 0).getDate()}` };
}

const fullName = (person?: { firstName: string; lastName: string } | null): string =>
  person ? `${person.firstName} ${person.lastName}` : "";

function toRow(payment: PaymentRecord): PaymentRow {
  const date = new Date(payment.paymentDate);
  return {
    id: payment.id,
    date: date.toLocaleDateString("uz-UZ", DATE_FORMAT),
    day: date.getDate(),
    studentId: payment.student?.id ?? "",
    studentName: fullName(payment.student) || fullName(payment.customer),
    className: payment.student?.enrollments?.[0]?.group.name ?? "-",
    amount: Number(payment.amount),
    method: payment.method,
    receiptNumber: payment.receiptNumber ?? "",
    cashier: fullName(payment.receivedBy) || (payment.cashbox?.name ?? ""),
  };
}

function shareByMethod(rows: PaymentRow[]) {
  return getActivePaymentMethods().map(({ code, name, color }) => ({
    code,
    name,
    color,
    percent: rows.length
      ? Math.round((rows.filter((row) => row.method === code).length / rows.length) * 100)
      : 0,
  }));
}

/** Bitta o'quv oyining rejasi, tushumi, to'lovlari va qarzdorlari. Hammasi serverdan. */
export function usePaymentMonth(monthKey: string, year = currentAcademicYear()) {
  const stats = ref<PaymentMonthStats | null>(null);
  const payments = ref<PaymentRow[]>([]);

  const month = computed<PaymentMonth>(
    () =>
      stats.value?.months.find(({ key }) => key === monthKey) ?? {
        key: monthKey,
        name: MONTHS[monthKey]?.name ?? monthKey,
        year,
        plan: 0,
        fact: 0,
        percent: 0,
      }
  );
  const metrics = computed(() => ({
    plan: month.value.plan,
    fact: month.value.fact,
    percent: month.value.percent,
    debt: stats.value?.totalDebt ?? 0,
    avgAmount: payments.value.length ? Math.round(month.value.fact / payments.value.length) : 0,
  }));
  const daily = computed(() =>
    Array.from({ length: 31 }, (_, i) =>
      payments.value.reduce((sum, row) => (row.day === i + 1 ? sum + row.amount : sum), 0)
    )
  );
  const methods = computed(() => shareByMethod(payments.value));

  onMounted(async () => {
    if (!MONTHS[monthKey]) return;
    const [statsResult, paymentsResult] = await Promise.allSettled([
      dashboardApi.getPaymentStats({ year, month: monthKey }),
      fetchAllPages(paymentsApi.getAll, monthPeriod(monthKey, year)),
    ]);
    if (statsResult.status === "fulfilled") stats.value = statsResult.value;
    if (paymentsResult.status === "fulfilled") {
      payments.value = paymentsResult.value.filter(({ status }) => status === "PAID").map(toRow);
    }
  });

  return { stats, payments, month, metrics, daily, methods };
}
