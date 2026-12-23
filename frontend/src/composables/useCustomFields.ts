import { ref, watch } from "vue";

import { customFieldService } from "@/services/custom-field.service";
import type {
  CustomFieldEntity,
  FieldDefinition,
  UpdateFieldDefinitionPayload,
} from "@/types/custom-field";
import toast from "@/utils/toast";

const errorMessage = (err: unknown, fallback: string): string =>
  err instanceof Error && err.message ? err.message : fallback;

/**
 * Composable for Custom Field Definitions of one ERP entity at a time
 */
export function useCustomFields() {
  const activeEntity = ref<CustomFieldEntity>("STUDENT");
  const fields = ref<FieldDefinition[]>([]);
  const loading = ref(false);
  const loadFailed = ref(false);
  const saving = ref(false);

  const fetchFields = async (): Promise<void> => {
    const entity = activeEntity.value;
    loading.value = true;
    loadFailed.value = false;
    fields.value = [];
    try {
      const result = await customFieldService.getAll(entity);
      // The user may have switched tabs while this request was in flight
      if (entity === activeEntity.value) fields.value = result;
    } catch (err) {
      if (entity !== activeEntity.value) return;
      loadFailed.value = true;
      toast.error(errorMessage(err, "Maydonlarni yuklab bo'lmadi"));
    } finally {
      if (entity === activeEntity.value) loading.value = false;
    }
  };

  const run = async (action: () => Promise<unknown>, done: string, failed: string) => {
    if (saving.value) return false;
    saving.value = true;
    try {
      await action();
      toast.success(done);
      await fetchFields();
      return true;
    } catch (err) {
      toast.error(errorMessage(err, failed));
      return false;
    } finally {
      saving.value = false;
    }
  };

  const createField = (key: string, payload: UpdateFieldDefinitionPayload) =>
    run(
      () => customFieldService.create({ ...payload, key, entityType: activeEntity.value }),
      "Yangi maydon qo'shildi",
      "Maydonni saqlab bo'lmadi"
    );

  const updateField = (id: string, payload: UpdateFieldDefinitionPayload) =>
    run(
      () => customFieldService.update(id, payload),
      "Maydon yangilandi",
      "Maydonni saqlab bo'lmadi"
    );

  const deleteField = (id: string) =>
    run(() => customFieldService.delete(id), "Maydon o'chirildi", "Maydonni o'chirib bo'lmadi");

  watch(activeEntity, fetchFields, { immediate: true });

  return {
    activeEntity,
    fields,
    loading,
    loadFailed,
    saving,
    fetchFields,
    createField,
    updateField,
    deleteField,
  };
}
