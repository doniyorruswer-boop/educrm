import { importExportApi } from "@/api/services";
import type { ImportPreview } from "@/types/import";
import { attempt } from "@/utils/attempt";

const failed = (status?: number): string =>
  status === 403
    ? "Lidlar import qilinmadi: buning uchun administrator huquqi kerak"
    : "Lidlar import qilinmadi. Fayl ustunlarini «Import shabloni» bilan solishtiring";

const firstErrors = ({ errors }: ImportPreview): string =>
  errors
    .slice(0, 3)
    .map(({ row, error }) => `${row}-qator: ${error}`)
    .join("; ");

/** CSV fayldagi to'g'ri qatorlarni serverga yozadi, xato qatorlarni aytadi. */
export async function importLeads(file: File): Promise<{ added: number; skipped: string }> {
  // shortcut: .xlsx o'qilmaydi, buning uchun yangi kutubxona kerak
  if (!/\.csv$/i.test(file.name)) {
    throw new Error("Excel faylni avval CSV qilib saqlang (Fayl, Boshqacha saqlash, CSV UTF-8)");
  }
  const csvContent = await file.text();
  const preview = await attempt(
    () => importExportApi.preview({ entityType: "LEAD", csvContent }),
    failed
  );
  if (!preview.validCount) throw new Error(`Faylda to'g'ri qator yo'q. ${firstErrors(preview)}`);
  const { importedCount } = await attempt(
    () => importExportApi.confirm({ entityType: "LEAD", rows: preview.validRows }),
    failed
  );
  return { added: importedCount, skipped: firstErrors(preview) };
}
