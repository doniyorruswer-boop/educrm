/* eslint-disable */
declare module "*.vue" {
  import type { DefineComponent } from "vue";
  const component: DefineComponent<{}, {}, any>;
  export default component;
}

declare module "@/config/brand.config" {
  interface BrandConfig {
    name: string;
    prefix: string;
    suffix: string;
    description: string;
    tagline: string;
    version: string;
    author: string;
  }
  const BRAND_CONFIG: BrandConfig;
  export default BRAND_CONFIG;
}

declare module "@/store/tenant" {
  export interface TenantStoreState {
    businessType: string;
    terminology: Record<string, string>;
    enabledModules: string[];
    [key: string]: unknown;
  }
  export function useTenantStore(): {
    businessType: string;
    terminology: Record<string, string>;
    enabledModules: string[];
    [key: string]: unknown;
  };
}

declare module "@/api/schoolClassesData" {
  export function loadSchoolClasses(
    businessType?: string
  ): { id: string; name: string; studentsCount: number }[];
  export function getStudentsByClass(
    classId: string,
    className: string,
    count: number,
    businessType?: string
  ): {
    id: string;
    studentId: string;
    fullName: string;
    className: string;
    parentName: string;
    parentPhone: string;
  }[];
}

declare module "@/api/services" {
  import type {
    CreateFieldDefinitionPayload,
    CustomFieldEntity,
    FieldDefinition,
    UpdateFieldDefinitionPayload,
  } from "@/types/custom-field";
  import type { ImportPreview } from "@/types/import";
  import type { CreatePaymentDto, PaymentMonthStats, PaymentRecord } from "@/types/payment";
  import type { EnrollStudentPayload, Student } from "@/types/student";

  export const customFieldsApi: {
    getDefinitions(params?: { entityType?: CustomFieldEntity }): Promise<FieldDefinition[]>;
    createDefinition(data: CreateFieldDefinitionPayload): Promise<FieldDefinition>;
    updateDefinition(id: string, data: UpdateFieldDefinitionPayload): Promise<FieldDefinition>;
    deleteDefinition(id: string): Promise<FieldDefinition>;
  };
  export const studentsApi: {
    getAll<T = Student>(params?: object): Promise<{ items: T[]; meta: { totalPages: number } }>;
    create(data: EnrollStudentPayload): Promise<Student>;
    update(id: string, data: Partial<EnrollStudentPayload>): Promise<Student>;
    delete(id: string): Promise<unknown>;
  };
  export const groupsApi: {
    addStudent(groupId: string, studentId: string): Promise<unknown>;
    transferStudent(groupId: string, targetId: string, studentId: string): Promise<unknown>;
  };
  export const paymentsApi: {
    getAll(params?: object): Promise<{ items: PaymentRecord[]; meta: { totalPages: number } }>;
    create(data: CreatePaymentDto): Promise<unknown>;
  };
  export const importExportApi: {
    preview(data: { entityType: string; csvContent: string }): Promise<ImportPreview>;
    confirm(data: {
      entityType: string;
      rows: Record<string, unknown>[];
    }): Promise<{ importedCount: number }>;
  };
  export const dashboardApi: {
    getPaymentStats(params: { year: string; month?: string }): Promise<PaymentMonthStats>;
  };
}

declare module "@/config/paymentMethods" {
  export function getActivePaymentMethods(): { code: string; name: string; color: string }[];
}

declare module "@/utils/storage" {
  export function safeJsonParse<T>(value: string | null, fallback: T): T;
}

declare module "@/utils/toast" {
  const toast: {
    success(message: string, title?: string, duration?: number): number;
    error(message: string, title?: string, duration?: number): number;
    warning(message: string, title?: string, duration?: number): number;
  };
  export default toast;
}
