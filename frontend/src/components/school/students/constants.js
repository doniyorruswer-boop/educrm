import { STUDENT_DEBT_OPTIONS, STUDENT_STAGES } from "@/constants/education.constants";

export const DATE_CHIPS = [
  { id: "ALL", label: "Barchasi" },
  { id: "TODAY", label: "Bugun" },
  { id: "THIS_WEEK", label: "Shu hafta" },
  { id: "THIS_MONTH", label: "Shu oy" },
  { id: "THIS_YEAR", label: "Shu yil" },
];

/** Bosqich qiymati serverdagi holatga bog'liq va o'zgarmaydi, faqat yozuvi muassasaga moslanadi. */
export const stageLabel = (stage, studentLabel) => (stage === "O'quvchi" ? studentLabel : stage);
export const getStageOptions = ({ studentLabel }) =>
  STUDENT_STAGES.map(({ value }) => ({ value, label: stageLabel(value, studentLabel) }));
export const DEBT_OPTIONS = STUDENT_DEBT_OPTIONS;

export const getTableColumns = ({ studentLabel, classLabel }) => [
  { key: "fullName", label: `${studentLabel} (F.I.SH)`, sortable: true },
  {
    key: "className",
    label: classLabel,
    align: "center",
    thClass: "py-3.5 px-4 text-center whitespace-nowrap",
  },
  {
    key: "stage",
    label: "Bosqich",
    align: "center",
    thClass: "py-3.5 px-4 text-center whitespace-nowrap",
  },
  { key: "phone", label: "Telefon", thClass: "py-3.5 px-4 whitespace-nowrap" },
  {
    key: "monthlyFee",
    label: "To'lov summasi",
    align: "right",
    sortable: true,
    thClass: "py-3.5 px-4 text-right whitespace-nowrap",
  },
  {
    key: "debt",
    label: "Qarzdorlik",
    align: "right",
    sortable: true,
    thClass: "py-3.5 px-4 text-right whitespace-nowrap",
  },
  {
    key: "status",
    label: "Holati",
    align: "center",
    thClass: "py-3.5 px-4 text-center whitespace-nowrap",
  },
  {
    key: "actions",
    label: "Amallar",
    align: "right",
    thClass: "py-3.5 px-4 text-right whitespace-nowrap",
  },
];
