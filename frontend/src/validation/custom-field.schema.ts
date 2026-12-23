import * as yup from "yup";

import type { CustomFieldType } from "@/types/custom-field";

const OPTION_TYPES: CustomFieldType[] = ["SELECT", "MULTI_SELECT"];

export const hasOptions = (fieldType: CustomFieldType): boolean => OPTION_TYPES.includes(fieldType);

export const parseOptions = (text: string): string[] => [
  ...new Set(
    text
      .split(",")
      .map((option) => option.trim())
      .filter(Boolean)
  ),
];

export const customFieldSchema = yup.object({
  label: yup.string().trim().required("Maydon nomini kiritish shart"),

  key: yup
    .string()
    .trim()
    .required("Tizim kalitini kiritish shart")
    .matches(/^[a-z][a-z0-9_]*$/, {
      message: "Faqat kichik lotin harfi, raqam va _ (masalan: qon_guruhi)",
      excludeEmptyString: true,
    }),

  fieldType: yup.string<CustomFieldType>().required("Maydon turini tanlash shart"),

  optionsText: yup.string().when("fieldType", {
    is: hasOptions,
    then: (schema) =>
      schema.test(
        "has-options",
        "Kamida 2 ta har xil variant kiriting",
        (value) => parseOptions(value ?? "").length >= 2
      ),
  }),
});
