import type { CustomFieldEntity, CustomFieldType } from "@/types/custom-field";

export const DEFAULT_FIELD_GROUP = "Asosiy";

export const CUSTOM_FIELD_ENTITIES: { id: CustomFieldEntity; label: string; icon: string }[] = [
  { id: "STUDENT", label: "O'quvchilar", icon: "solar:square-academic-cap-bold" },
  { id: "LEAD", label: "Lidlar", icon: "solar:user-plus-bold" },
  { id: "CUSTOMER", label: "Mijozlar", icon: "solar:users-group-rounded-bold" },
  { id: "GROUP", label: "Guruhlar", icon: "solar:layers-bold" },
  { id: "COURSE", label: "Kurslar", icon: "solar:book-bold" },
  { id: "USER", label: "Xodimlar", icon: "solar:case-bold" },
];

export const CUSTOM_FIELD_TYPE_LABELS: Record<CustomFieldType, string> = {
  TEXT: "Matn",
  TEXTAREA: "Uzun matn",
  NUMBER: "Raqam",
  DATE: "Sana",
  DATETIME: "Sana va vaqt",
  BOOLEAN: "Ha / Yo'q",
  SELECT: "Ro'yxatdan bitta",
  MULTI_SELECT: "Ro'yxatdan bir nechta",
  EMAIL: "Email",
  PHONE: "Telefon",
  URL: "Havola",
  FILE: "Fayl",
};

/** FILE is left out: DynamicField.vue has no upload input for it yet. */
export const CUSTOM_FIELD_TYPE_OPTIONS = (
  Object.keys(CUSTOM_FIELD_TYPE_LABELS) as CustomFieldType[]
)
  .filter((value) => value !== "FILE")
  .map((value) => ({ value, label: CUSTOM_FIELD_TYPE_LABELS[value] }));
