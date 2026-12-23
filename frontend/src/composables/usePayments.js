import { ref } from "vue";

import { paymentService } from "@/services/payment.service";
import toast from "@/utils/toast";

/**
 * Composable for Student Quick Payments
 */
export function usePayments() {
  const isSubmitting = ref(false);
  const paymentError = ref("");

  const submitStudentPayment = async ({ studentId, amount, method, notes }) => {
    if (!studentId || !amount) {
      paymentError.value = "O'quvchi va summa to'ldirilishi shart";
      return false;
    }
    isSubmitting.value = true;
    paymentError.value = "";
    try {
      await paymentService.create({
        studentId,
        amount: Number(amount),
        method,
        notes: notes || "",
      });
      return true;
    } catch (err) {
      console.error("[usePayments] Payment failed:", err);
      paymentError.value = "To'lov yozilmadi. O'quvchining to'lovlarini tekshirib, qayta urining";
      toast.error(paymentError.value);
      return false;
    } finally {
      isSubmitting.value = false;
    }
  };

  return {
    isSubmitting,
    paymentError,
    submitStudentPayment,
  };
}
