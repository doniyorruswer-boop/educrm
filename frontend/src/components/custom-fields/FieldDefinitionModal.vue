<script setup lang="ts">
import { computed, reactive, ref } from "vue";
import { ValidationError } from "yup";

import FormInput from "@/components/FormInput.vue";
import FormSelect from "@/components/FormSelect.vue";
import {
  CUSTOM_FIELD_TYPE_OPTIONS,
  DEFAULT_FIELD_GROUP,
} from "@/constants/custom-fields.constants";
import type {
  FieldDefinition,
  FieldDefinitionForm,
  UpdateFieldDefinitionPayload,
} from "@/types/custom-field";
import { customFieldSchema, hasOptions, parseOptions } from "@/validation";

defineProps<{ saving: boolean }>();

const emit = defineEmits<{
  (e: "save", payload: UpdateFieldDefinitionPayload, key: string, id: string | null): void;
}>();

const modalRef = ref<{ open: () => void; close: () => void } | null>(null);
const editingId = ref<string | null>(null);
const errors = ref<Partial<Record<keyof FieldDefinitionForm, string>>>({});

const emptyForm = (): FieldDefinitionForm => ({
  label: "",
  key: "",
  fieldType: "TEXT",
  optionsText: "",
  fieldGroup: DEFAULT_FIELD_GROUP,
  isRequired: false,
});

const form = reactive<FieldDefinitionForm>(emptyForm());
const showOptions = computed(() => hasOptions(form.fieldType));

const open = (field: FieldDefinition | null = null) => {
  editingId.value = field?.id ?? null;
  errors.value = {};
  Object.assign(
    form,
    emptyForm(),
    field && {
      label: field.label,
      key: field.key,
      fieldType: field.fieldType,
      optionsText: (field.options ?? []).join(", "),
      fieldGroup: field.fieldGroup || DEFAULT_FIELD_GROUP,
      isRequired: field.isRequired,
    }
  );
  modalRef.value?.open();
};

const close = () => modalRef.value?.close();

const validate = (): boolean => {
  errors.value = {};
  try {
    customFieldSchema.validateSync(form, { abortEarly: false });
    return true;
  } catch (err) {
    if (!(err instanceof ValidationError)) throw err;
    errors.value = Object.fromEntries(err.inner.map((e) => [e.path, e.message]));
    return false;
  }
};

const handleSubmit = () => {
  if (!validate()) return;
  const payload: UpdateFieldDefinitionPayload = {
    label: form.label.trim(),
    fieldType: form.fieldType,
    options: showOptions.value ? parseOptions(form.optionsText) : undefined,
    fieldGroup: form.fieldGroup.trim() || DEFAULT_FIELD_GROUP,
    isRequired: form.isRequired,
  };
  emit("save", payload, form.key.trim(), editingId.value);
};

defineExpose({ open, close });
</script>

<template>
  <Vmodal
    ref="modalRef"
    :hide-button="true"
    icon="solar:widget-add-bold"
    :title="editingId ? 'Maydonni tahrirlash' : 'Yangi maydon'"
  >
    <template #body>
      <div class="space-y-4 font-lexend">
        <FormInput
          v-model="form.label"
          label="Maydon nomi"
          placeholder="Masalan: Qon guruhi"
          :error="errors.label"
          required
        />
        <FormInput
          v-model="form.key"
          label="Tizim kaliti"
          placeholder="masalan: qon_guruhi"
          :hint="editingId ? 'Kalit yaratilgandan keyin o\'zgarmaydi' : 'Lotin harfi, raqam va _'"
          :disabled="!!editingId"
          :error="errors.key"
          required
        />
        <FormSelect
          v-model="form.fieldType"
          label="Maydon turi"
          :options="CUSTOM_FIELD_TYPE_OPTIONS"
          :error="errors.fieldType"
          required
        />
        <FormInput
          v-if="showOptions"
          v-model="form.optionsText"
          label="Variantlar"
          placeholder="I, II, III, IV"
          hint="Vergul bilan ajrating"
          :error="errors.optionsText"
          required
        />
        <FormInput
          v-model="form.fieldGroup"
          label="Bo'lim"
          placeholder="Masalan: Shaxsiy ma'lumotlar"
        />
        <label
          class="flex items-center gap-3 text-xs font-semibold text-gray-700 dark:text-gray-300 cursor-pointer"
        >
          <input
            v-model="form.isRequired"
            type="checkbox"
            class="w-4 h-4 text-primary rounded border-gray-300 focus:ring-primary"
          />
          To'ldirilishi majburiy
        </label>
      </div>
    </template>
    <template #footer>
      <div class="flex items-center justify-end gap-3">
        <AppButton size="sm" @click="close">Bekor qilish</AppButton>
        <AppButton
          variant="primary"
          size="sm"
          :loading="saving"
          :disabled="saving"
          @click="handleSubmit"
        >
          Saqlash
        </AppButton>
      </div>
    </template>
  </Vmodal>
</template>
