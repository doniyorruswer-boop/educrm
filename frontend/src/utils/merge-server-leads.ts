import { isBrowserOnly } from "@/utils/browser-only";

interface Lead {
  id: string;
  status: string;
  stage?: unknown;
  phone?: string;
  course?: { name: string } | null;
  courseName?: string;
}

/**
 * Serverdagi lidlar asosiy manba. Brauzer nusxasidan faqat serverda yo'q maydonlar
 * (masalan, ota-ona ismi) va hali serverga yetib bormagan lidlar olinadi.
 */
export function mergeServerLeads(cached: Lead[], server: Lead[]): Lead[] {
  const unsynced = cached.filter((lead) => isBrowserOnly(lead.id));
  const merged = server.map((lead) => {
    const copy =
      cached.find((c) => c.id === lead.id) ??
      unsynced.find((c) => c.phone && c.phone === lead.phone);
    return {
      ...copy,
      ...lead,
      stage: lead.status,
      courseName: lead.course?.name ?? copy?.courseName,
    };
  });
  const serverPhones = new Set(server.map((lead) => lead.phone));

  return [...merged, ...unsynced.filter((lead) => !lead.phone || !serverPhones.has(lead.phone))];
}
