export interface ImportPreview {
  validCount: number;
  invalidCount: number;
  errors: { row: number; error: string }[];
  validRows: Record<string, unknown>[];
}
