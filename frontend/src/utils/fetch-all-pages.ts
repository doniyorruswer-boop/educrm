interface Page<T> {
  items: T[];
  meta: { totalPages: number };
}

const MAX_PAGE_SIZE = 100; // backend PaginationDto: @Max(100)

/**
 * Sahifalangan ro'yxatni to'liq yuklaydi: sahifadagi jami va balans hamma yozuvdan hisoblanadi.
 * shortcut: server bir manzilga daqiqasiga 60 so'rov beradi, ya'ni ko'pi bilan 6000 yozuv;
 * undan oshganda qidiruv, saralash va jamlarni serverga o'tkazish kerak.
 */
export async function fetchAllPages<T>(
  getPage: (params: object) => Promise<Page<T>>,
  params: object = {}
): Promise<T[]> {
  const load = (page: number) => getPage({ ...params, page, limit: MAX_PAGE_SIZE });
  const first = await load(1);
  const rest = await Promise.all(
    Array.from({ length: first.meta.totalPages - 1 }, (_, i) => load(i + 2))
  );
  return [first, ...rest].flatMap((page) => page.items);
}
