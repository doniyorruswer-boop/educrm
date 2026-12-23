/**
 * Finance Business & API Service
 */
import { paymentsApi } from "@/api/services";
import { fetchAllPages } from "@/utils/fetch-all-pages";

export const financeService = {
  async getPayments(params = {}) {
    try {
      return await fetchAllPages(paymentsApi.getAll, params);
    } catch (err) {
      console.error("[FinanceService.getPayments] Error:", err);
      return [];
    }
  },

  async getSummary() {
    try {
      const summary = await paymentsApi.getSummary();
      return {
        totalIncome: Number(summary.totalIncome) || 0,
        monthlyIncome: Number(summary.monthlyIncome) || 0,
      };
    } catch (err) {
      console.error("[FinanceService.getSummary] Error:", err);
      return { totalIncome: 0, monthlyIncome: 0 };
    }
  },

  toStudentOptions(students) {
    return students.map((s) => ({
      value: s.id,
      label: `${s.firstName || ""} ${s.lastName || ""} (${s.phone || ""})`.trim(),
    }));
  },

  async createPayment(payload) {
    return paymentsApi.create(payload);
  },
};
