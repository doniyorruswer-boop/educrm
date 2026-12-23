/**
 * Custom Field Definitions API Service
 */
import { customFieldsApi } from "@/api/services";
import type {
  CreateFieldDefinitionPayload,
  CustomFieldEntity,
  FieldDefinition,
  UpdateFieldDefinitionPayload,
} from "@/types/custom-field";

export const customFieldService = {
  getAll(entityType: CustomFieldEntity): Promise<FieldDefinition[]> {
    return customFieldsApi.getDefinitions({ entityType });
  },

  create(payload: CreateFieldDefinitionPayload): Promise<FieldDefinition> {
    return customFieldsApi.createDefinition(payload);
  },

  update(id: string, payload: UpdateFieldDefinitionPayload): Promise<FieldDefinition> {
    return customFieldsApi.updateDefinition(id, payload);
  },

  delete(id: string): Promise<FieldDefinition> {
    return customFieldsApi.deleteDefinition(id);
  },
};
