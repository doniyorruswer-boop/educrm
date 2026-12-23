<script setup lang="ts">
import { ref } from "vue";

import Badge from "@/components/Badge.vue";
import TabsNav from "@/components/common/TabsNav.vue";
import FieldDefinitionModal from "@/components/custom-fields/FieldDefinitionModal.vue";
import { useCustomFields } from "@/composables/useCustomFields";
import {
  CUSTOM_FIELD_ENTITIES,
  CUSTOM_FIELD_TYPE_LABELS,
  DEFAULT_FIELD_GROUP,
} from "@/constants/custom-fields.constants";
import type { FieldDefinition, UpdateFieldDefinitionPayload } from "@/types/custom-field";

const { activeEntity, fields, loading, loadFailed, saving, createField, updateField, deleteField } =
  useCustomFields();

const formModal = ref<InstanceType<typeof FieldDefinitionModal> | null>(null);
const confirmModal = ref<{ open: () => void; close: () => void } | null>(null);
const fieldToDelete = ref<FieldDefinition | null>(null);

const columns = [
  { key: "label", label: "Maydon nomi" },
  { key: "key", label: "Tizim kaliti" },
  { key: "fieldType", label: "Turi" },
  { key: "fieldGroup", label: "Bo'lim" },
  { key: "isRequired", label: "Majburiy", align: "center", tdClass: "py-3.5 px-4 text-center" },
];

const openCreate = () => formModal.value?.open();

const handleSave = async (
  payload: UpdateFieldDefinitionPayload,
  key: string,
  id: string | null
) => {
  const saved = id ? await updateField(id, payload) : await createField(key, payload);
  if (saved) formModal.value?.close();
};

const askDelete = (field: FieldDefinition) => {
  fieldToDelete.value = field;
  confirmModal.value?.open();
};

const handleDelete = async () => {
  if (!fieldToDelete.value) return;
  if (await deleteField(fieldToDelete.value.id)) confirmModal.value?.close();
};

defineExpose({ openCreate });
</script>

<template>
  <div class="field-definition-manager font-lexend">
    <TabsNav v-model="activeEntity" :tabs="CUSTOM_FIELD_ENTITIES" />

    <AppTable
      :columns="columns"
      :data="fields"
      :loading="loading"
      item-label="maydon"
      :empty-text="
        loadFailed ? 'Maydonlarni yuklab bo\'lmadi' : 'Bu bo\'limda hali maxsus maydon yo\'q'
      "
    >
      <template #cell(label)="{ row }">
        <span class="font-bold text-gray-800 dark:text-gray-100">{{ row.label }}</span>
      </template>
      <template #cell(key)="{ row }">
        <span class="font-mono text-xs text-gray-500 dark:text-gray-400">{{ row.key }}</span>
      </template>
      <template #cell(fieldType)="{ row }">
        <Badge variant="primary">
          {{ CUSTOM_FIELD_TYPE_LABELS[row.fieldType as FieldDefinition["fieldType"]] }}
        </Badge>
      </template>
      <template #cell(fieldGroup)="{ row }">{{ row.fieldGroup || DEFAULT_FIELD_GROUP }}</template>
      <template #cell(isRequired)="{ row }">
        <Badge :variant="row.isRequired ? 'danger' : 'neutral'">
          {{ row.isRequired ? "Ha" : "Yo'q" }}
        </Badge>
      </template>
      <template #actions="{ row }">
        <AppActionButtons
          :actions="['edit', 'delete']"
          :row="row"
          @edit="formModal?.open(row)"
          @delete="askDelete(row)"
        />
      </template>
    </AppTable>

    <FieldDefinitionModal ref="formModal" :saving="saving" @save="handleSave" />

    <AppConfirmModal
      ref="confirmModal"
      title="Maydonni o'chirish"
      confirm-text="O'chirish"
      :message="`«${fieldToDelete?.label}» maydoni o'chirilsinmi?`"
      description="Maydon ro'yxatdan olib tashlanadi."
      @confirm="handleDelete"
    />
  </div>
</template>
