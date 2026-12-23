import { computed, onMounted, ref } from "vue";

import { groupsApi } from "@/api/services";
import { schoolStudentService } from "@/services/school-student.service";
import { isBrowserOnly } from "@/utils/browser-only";
import { downloadCsv } from "@/utils/download-csv";
import toast from "@/utils/toast";

import { useConfirmModal } from "./useConfirmModal";
import { useFormatters } from "./useFormatters";
import { usePagination } from "./usePagination";
import { useStudentEnrollment } from "./useStudentEnrollment";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Tezkor sana tugmasi tanlagan davrning birinchi kuni. */
function periodStart(chip) {
  const now = new Date();
  const [year, month, day] = [now.getFullYear(), now.getMonth(), now.getDate()];
  return {
    TODAY: new Date(year, month, day),
    THIS_WEEK: new Date(year, month, day - ((now.getDay() + 6) % 7)),
    THIS_MONTH: new Date(year, month, 1),
    THIS_YEAR: new Date(year, 0, 1),
  }[chip];
}

export function useSchoolStudents() {
  const { formatMoney } = useFormatters();

  // 1. Asosiy Ro'yxat Holati
  const studentsList = ref([]);
  const classes = ref([]);
  const isSaving = ref(false);
  const selectedStudentIds = ref([]);

  // 2. Filtrlar Holati
  const searchQuery = ref("");
  const selectedClass = ref("ALL");
  const selectedStage = ref("ALL");
  const selectedDebtFilter = ref("ALL");
  const activeDateChip = ref("ALL");
  const customDateFrom = ref(null);
  const customDateTo = ref(null);

  // 3. Modallar Holati
  const showCreateModal = ref(false);
  const showEditModal = ref(false);
  const showPaymentModal = ref(false);
  const editingStudent = ref(null);
  const payingStudent = ref(null);

  const deleteModal = useConfirmModal();
  const bulkDeleteModal = useConfirmModal();

  const classNames = computed(() => classes.value.map(({ name }) => name));
  const classFees = computed(() =>
    Object.fromEntries(classes.value.map(({ name, course }) => [name, Number(course?.price || 0)]))
  );
  const classOptions = computed(() =>
    classNames.value.map((name) => ({ label: name, value: name }))
  );

  // 4. Filtrlangan Ma'lumotlar
  const filteredStudents = computed(() => {
    let list = [...studentsList.value];

    const q = searchQuery.value.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (s) =>
          s.fullName.toLowerCase().includes(q) ||
          (/\d/.test(q) && s.phone.replace(/\D/g, "").includes(q.replace(/\D/g, ""))) ||
          (s.parentName && s.parentName.toLowerCase().includes(q))
      );
    }

    if (selectedClass.value !== "ALL") {
      list = list.filter((s) => s.className === selectedClass.value);
    }

    if (selectedStage.value !== "ALL") {
      list = list.filter((s) => s.stage === selectedStage.value);
    }

    if (selectedDebtFilter.value === "DEBT") {
      list = list.filter((s) => (s.debt || 0) > 0);
    } else if (selectedDebtFilter.value === "NO_DEBT") {
      list = list.filter((s) => (s.debt || 0) === 0);
    }

    const isCustom = activeDateChip.value === "CUSTOM";
    const from = isCustom ? customDateFrom.value : periodStart(activeDateChip.value);
    const to = isCustom && customDateTo.value ? Date.parse(customDateTo.value) + DAY_MS : Infinity;
    if (from) list = list.filter((s) => new Date(s.createdAt) >= new Date(from));
    return list.filter((s) => Date.parse(s.createdAt) < to);
  });

  // Composable Pagination
  const pagination = usePagination(filteredStudents, { initialPerPage: 10 });

  const paidCount = computed(() => studentsList.value.filter((s) => (s.debt || 0) === 0).length);
  const debtCount = computed(() => studentsList.value.filter((s) => (s.debt || 0) > 0).length);
  const isFiltered = computed(() =>
    Boolean(
      searchQuery.value ||
      selectedClass.value !== "ALL" ||
      selectedStage.value !== "ALL" ||
      selectedDebtFilter.value !== "ALL" ||
      activeDateChip.value !== "ALL"
    )
  );

  // 5. Harakatlar va Metodlar
  async function fetchStudents() {
    try {
      [studentsList.value, classes.value] = await Promise.all([
        schoolStudentService.getAll(),
        groupsApi.getAll(),
      ]);
    } catch (err) {
      console.error("[useSchoolStudents] Error fetching students:", err);
    }
  }

  /** Oyna faqat server qabul qilgach yopiladi: xatoda kiritilgan ma'lumot yo'qolmaydi. */
  async function save(action, modal, message, title) {
    if (isSaving.value) return;
    isSaving.value = true;
    try {
      await action();
      modal.value = false;
      toast.success(message, title);
    } catch (err) {
      toast.error(err.message);
    } finally {
      isSaving.value = false;
    }
    await fetchStudents();
  }

  const classIdOf = (form) => classes.value.find(({ name }) => name === form.className)?.id ?? "";

  let enrollment = useStudentEnrollment();
  async function createStudent(form) {
    const student = schoolStudentService.toPayload(form);
    const existing = await enrollment.findExisting(student.phone);
    if (existing) {
      throw new Error(`Bu telefon raqami ${existing.lastName} ${existing.firstName} nomida bor`);
    }
    await enrollment.enroll({ student, groupId: classIdOf(form), payment: null });
    enrollment = useStudentEnrollment();
  }

  function handleCreateStudent(form) {
    const message = `${form.fullName} muvaffaqiyatli qo'shildi!`;
    return save(() => createStudent(form), showCreateModal, message, "Yangi o'quvchi");
  }

  async function updateStudent(form) {
    if (!isBrowserOnly(form.id)) {
      const row = studentsList.value.find(({ id }) => id === form.id);
      return schoolStudentService.update(row, form, classIdOf(form));
    }
    await createStudent(form);
    schoolStudentService.forgetUnsent(form.id);
  }

  function handleEditStudent(form) {
    const message = "O'quvchi ma'lumotlari yangilandi!";
    return save(() => updateStudent(form), showEditModal, message, "Muvaffaqiyatli");
  }

  function handlePaymentConfirm({ studentId, amount, paymentType }) {
    return save(
      () => schoolStudentService.pay(studentId, Number(amount), paymentType),
      showPaymentModal,
      `${formatMoney(amount)} to'lov qabul qilindi!`,
      "To'lov"
    );
  }

  function openEditModal(st) {
    editingStudent.value = st;
    showEditModal.value = true;
  }

  function openPaymentModal(st) {
    payingStudent.value = st;
    showPaymentModal.value = true;
  }

  function confirmDelete(st) {
    deleteModal.open(st);
  }

  async function executeDelete() {
    const student = deleteModal.targetItem.value;
    const message = `${student.fullName} tizimdan o'chirildi.`;
    await save(
      () => schoolStudentService.remove(student.id),
      deleteModal.isOpen,
      message,
      "O'chirildi"
    );
  }

  async function removeAll(ids) {
    const results = await Promise.allSettled(ids.map(schoolStudentService.remove));
    const failed = ids.filter((_, i) => results[i].status === "rejected");
    selectedStudentIds.value = failed;
    if (failed.length)
      throw new Error(`${ids.length} ta o'quvchidan ${failed.length} tasi o'chirilmadi`);
  }

  async function executeBulkDelete() {
    const ids = [...selectedStudentIds.value];
    const message = `${ids.length} ta o'quvchi o'chirildi.`;
    await save(() => removeAll(ids), bulkDeleteModal.isOpen, message, "Ommaviy o'chirish");
  }

  function resetAllFilters() {
    searchQuery.value = "";
    selectedClass.value = "ALL";
    selectedStage.value = "ALL";
    selectedDebtFilter.value = "ALL";
    activeDateChip.value = "ALL";
    customDateFrom.value = null;
    customDateTo.value = null;
    pagination.resetPage();
  }

  function handleDateRangeChange(payload) {
    customDateFrom.value = payload.start;
    customDateTo.value = payload.end;
    activeDateChip.value = "CUSTOM";
  }

  function exportToExcel() {
    const rows = filteredStudents.value.map((s) => ({
      ID: s.studentId,
      FIO: s.fullName,
      Sinf: s.className,
      Bosqich: s.stage,
      Telefon: s.phone,
      OylikTolv: s.monthlyFee,
      Qarzdorlik: s.debt,
      OtaOnasi: s.parentName,
      OtaOnasiTel: s.parentPhone,
      Holati: s.status,
    }));

    downloadCsv(`Maktab_Oquvchilari_${new Date().toISOString().slice(0, 10)}.csv`, rows);
    toast.success("Excel ro'yxat muvaffaqiyatli yuklab olindi!", "Eksport");
  }

  onMounted(fetchStudents);

  return {
    studentsList,
    selectedStudentIds,
    searchQuery,
    selectedClass,
    selectedStage,
    selectedDebtFilter,
    activeDateChip,
    customDateFrom,
    customDateTo,
    showCreateModal,
    showEditModal,
    showPaymentModal,
    editingStudent,
    payingStudent,
    deleteModal,
    bulkDeleteModal,
    classNames,
    classFees,
    classOptions,
    filteredStudents,
    pagination,
    paidCount,
    debtCount,
    isFiltered,
    fetchStudents,
    handleCreateStudent,
    handleEditStudent,
    handlePaymentConfirm,
    openEditModal,
    openPaymentModal,
    confirmDelete,
    executeDelete,
    executeBulkDelete,
    resetAllFilters,
    handleDateRangeChange,
    exportToExcel,
  };
}

export default useSchoolStudents;
