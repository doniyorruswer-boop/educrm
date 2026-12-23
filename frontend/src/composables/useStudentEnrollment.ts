import { groupsApi, paymentsApi, studentsApi } from "@/api/services";
import type { CreatePaymentDto } from "@/types/payment";
import type { EnrollStudentPayload, Student } from "@/types/student";
import { attempt } from "@/utils/attempt";

interface EnrollmentRequest {
  student: EnrollStudentPayload;
  groupId: string;
  payment: Omit<CreatePaymentDto, "studentId"> | null;
}

/**
 * Bitta o'quvchini qabul qilish: o'quvchi, guruh, to'lov. Qadam yiqilsa, qayta urinish o'sha
 * joydan davom etadi, shuning uchun o'quvchi ham, to'lov ham ikki marta yozilmaydi.
 */
export function useStudentEnrollment() {
  let target: Student | null = null;
  let joinedGroupId = "";

  const findExisting = async (phone: string): Promise<Student | undefined> => {
    if (target?.phone === phone) return undefined;
    target = null;
    joinedGroupId = "";
    const { items } = await attempt(
      () => studentsApi.getAll({ search: phone }),
      () => "O'quvchi bazadan qidirilmadi. Qayta urinib ko'ring"
    );
    return items.find((student) => student.phone === phone);
  };

  const useExisting = (student: Student): void => {
    target = student;
  };

  const enroll = async ({ student, groupId, payment }: EnrollmentRequest): Promise<Student> => {
    const saved =
      target ??
      (await attempt(
        () => studentsApi.create(student),
        (status) =>
          status === 409
            ? "O'quvchi saqlanmadi: bu telefon raqami boshqa filialdagi o'quvchida bor"
            : "O'quvchi saqlanmadi. Ma'lumotlarni tekshirib, qayta urinib ko'ring"
      ));
    target = saved;

    if (groupId && groupId !== joinedGroupId) {
      await attempt(
        () => groupsApi.addStudent(groupId, saved.id),
        () => "O'quvchi saqlandi, lekin guruhga qo'shilmadi. Guruhda joy borligini tekshiring"
      );
      joinedGroupId = groupId;
    }

    if (payment) {
      await attempt(
        () => paymentsApi.create({ ...payment, studentId: saved.id }),
        (status) =>
          status
            ? "O'quvchi saqlandi, lekin to'lov yozilmadi. Qayta urinib ko'ring"
            : "Server javob bermadi. Qayta bosishdan oldin o'quvchining to'lovlarini tekshiring"
      );
    }
    return saved;
  };

  return { findExisting, useExisting, enroll };
}
