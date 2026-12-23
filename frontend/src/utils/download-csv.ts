type Cell = string | number | null | undefined;

// Excel "=", "@" yoki "+matn" bilan boshlangan katakni formula deb bajaradi
const isFormula = (text: string): boolean => /^([=@\t\r]|[+-](?!\d))/.test(text);

const toCell = (value: Cell): string => {
  const text = String(value ?? "");
  return `"${(isFormula(text) ? `'${text}` : text).replace(/"/g, '""')}"`;
};

/** Qatorlarni Excel ochadigan CSV fayl qilib yuklab beradi; ustun nomlari birinchi qatordan olinadi. */
export function downloadCsv(filename: string, rows: Record<string, Cell>[]): void {
  const lines = [Object.keys(rows[0] ?? {}), ...rows.map((row) => Object.values(row))];
  const csv = lines.map((line) => line.map(toCell).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
