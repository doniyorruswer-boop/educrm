/** Prisma filter for a period. A bare end date means that whole day, not its first moment. */
export function dateRange(from?: string, to?: string) {
  if (!from && !to) return undefined;
  const end = to ? new Date(to) : undefined;
  if (end && to?.length === 10) end.setUTCHours(23, 59, 59, 999);
  return { gte: from ? new Date(from) : undefined, lte: end };
}
