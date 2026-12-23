export type CustomFieldType =
  | "TEXT"
  | "TEXTAREA"
  | "NUMBER"
  | "DATE"
  | "DATETIME"
  | "BOOLEAN"
  | "SELECT"
  | "MULTI_SELECT"
  | "EMAIL"
  | "PHONE"
  | "URL"
  | "FILE";

export type CustomFieldEntity = "STUDENT" | "LEAD" | "CUSTOMER" | "GROUP" | "COURSE" | "USER";

export interface FieldDefinition {
  id: string;
  entityType: CustomFieldEntity;
  key: string;
  label: string;
  fieldType: CustomFieldType;
  options?: string[] | null;
  fieldGroup?: string | null;
  isRequired: boolean;
}

export interface FieldDefinitionForm {
  label: string;
  key: string;
  fieldType: CustomFieldType;
  optionsText: string;
  fieldGroup: string;
  isRequired: boolean;
}

/** Backend rejects unknown properties, so `key` and `entityType` are sent only on create. */
export interface UpdateFieldDefinitionPayload {
  label: string;
  fieldType: CustomFieldType;
  options?: string[];
  fieldGroup: string;
  isRequired: boolean;
}

export interface CreateFieldDefinitionPayload extends UpdateFieldDefinitionPayload {
  entityType: CustomFieldEntity;
  key: string;
}
