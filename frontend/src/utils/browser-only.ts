/** Serverga yetib bormagan yozuv: id sini server emas, sahifaning o'zi bergan. */
export const isBrowserOnly = (id: unknown): boolean =>
  /^(lead|imp|student)-|^st-sch-\d{13}$/.test(String(id));
