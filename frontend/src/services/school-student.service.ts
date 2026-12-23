/**
 * Maktab o'quvchilari: server yozuvini jadval qatoriga, forma maydonlarini so'rovga aylantiradi.
 */
import { groupsApi, paymentsApi, studentsApi } from "@/api/services";
import type {
  EnrollStudentPayload,
  SchoolStudentForm,
  SchoolStudentRow,
  ServerStudent,
} from "@/types/student";
import { attempt } from "@/utils/attempt";
import { isBrowserOnly } from "@/utils/browser-only";
import { fetchAllPages } from "@/utils/fetch-all-pages";
import { safeJsonParse } from "@/utils/storage";

const STORAGE_KEY = "educrm_school_students_list_v2";
const digits = (phone: string): string => phone.replace(/\D/g, "");

function toRow(student: ServerStudent): SchoolStudentRow {
  const groups = student.enrollments.map(({ group }) => group);
  return {
    id: student.id,
    studentId: student.id.slice(0, 8),
    fullName: [student.lastName, student.firstName].filter(Boolean).join(" "),
    classId: groups[0]?.id ?? "",
    className: groups[0]?.name ?? "",
    stage: student.status === "NEW" ? "Sinov" : "O'quvchi",
    phone: student.phone,
    monthlyFee: groups.reduce((sum, { course }) => sum + Number(course?.price ?? 0), 0),
    debt: Math.max(0, -Number(student.balance)),
    parentName: student.parentName ?? "",
    parentPhone: student.parentPhone ?? "",
    createdAt: student.createdAt,
    status: ["ACTIVE", "NEW"].includes(student.status) ? "Faol" : "Nofaol",
  };
}

/** F.I.SH: birinchi so'z familiya, qolgani ism. */
function toFields(form: SchoolStudentForm): EnrollStudentPayload {
  if (form.stage === "Lid") throw new Error("Lid o'quvchi emas: uni Lidlar sahifasida qo'shing");
  const [first, ...rest] = form.fullName.trim().split(/\s+/);
  const parentPhone = digits(form.parentPhone ?? "");
  return {
    firstName: rest.join(" ") || first,
    lastName: rest.length ? first : "",
    phone: `+${digits(form.phone)}`,
    parentName: form.parentName?.trim() ?? "",
    parentPhone: parentPhone.length > 3 ? `+${parentPhone}` : "",
    status: form.stage === "Sinov" ? "NEW" : "ACTIVE",
  };
}

const readSaved = (): SchoolStudentRow[] => safeJsonParse(localStorage.getItem(STORAGE_KEY), []);

export const schoolStudentService = {
  /** Serverdagi o'quvchilar va brauzerda qolib, serverga yetib bormaganlari. */
  async getAll(): Promise<SchoolStudentRow[]> {
    const students = await fetchAllPages<ServerStudent>(studentsApi.getAll);
    const known = new Set(students.map(({ phone }) => digits(phone)));
    const unsent = readSaved().filter((s) => isBrowserOnly(s.id) && !known.has(digits(s.phone)));
    return [...unsent, ...students.map(toRow)];
  },

  forgetUnsent(id: string): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(readSaved().filter((s) => s.id !== id)));
  },

  toPayload(form: SchoolStudentForm): EnrollStudentPayload {
    const filled = Object.entries(toFields(form)).filter(([, value]) => value !== "");
    return Object.fromEntries(filled) as unknown as EnrollStudentPayload;
  },

  /** Faqat o'zgargan maydonlar ketadi, shunda muzlatilgan o'quvchi o'zi faollashib qolmaydi. */
  async update(row: SchoolStudentRow, form: SchoolStudentForm, classId: string): Promise<void> {
    const before = Object.entries(toFields(row));
    const after = toFields(form);
    const changed = Object.fromEntries(
      before.flatMap(([key, value]) => {
        const next = after[key as keyof EnrollStudentPayload];
        return next === value ? [] : [[key, next]];
      })
    );
    await attempt(
      async () => {
        if (Object.keys(changed).length) await studentsApi.update(row.id, changed);
      },
      () => "O'zgarishlar saqlanmadi. Ma'lumotlarni tekshirib, qayta urinib ko'ring"
    );
    if (!classId || classId === row.classId) return;
    await attempt(
      () =>
        row.classId
          ? groupsApi.transferStudent(row.classId, classId, row.id)
          : groupsApi.addStudent(classId, row.id),
      () => "O'quvchi boshqa sinfga o'tkazilmadi. Sinfda joy borligini tekshiring"
    );
  },

  async pay(studentId: string, amount: number, method: string): Promise<void> {
    if (isBrowserOnly(studentId)) {
      throw new Error("O'quvchi serverda yo'q. Avval «Tahrirlash» orqali saqlang");
    }
    await attempt(
      () => paymentsApi.create({ studentId, amount, method }),
      (status) =>
        status
          ? "To'lov yozilmadi. Summani tekshirib, qayta urinib ko'ring"
          : "Server javob bermadi. Qayta bosishdan oldin o'quvchining to'lovlarini tekshiring"
    );
  },

  async remove(id: string): Promise<void> {
    if (isBrowserOnly(id)) return schoolStudentService.forgetUnsent(id);
    await attempt(
      () => studentsApi.delete(id),
      () => "O'quvchi o'chirilmadi. Qayta urinib ko'ring"
    );
  },
};
