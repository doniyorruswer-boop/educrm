const statusOf = (err: unknown): number | undefined =>
  (err as { response?: { status?: number } }).response?.status;

/** Server xatosi o'rniga foydalanuvchiga tushunarli matn chiqadi, keyingi qadam bajarilmaydi. */
export async function attempt<T>(
  action: () => Promise<T>,
  describe: (status?: number) => string
): Promise<T> {
  try {
    return await action();
  } catch (err) {
    throw new Error(describe(statusOf(err)));
  }
}
