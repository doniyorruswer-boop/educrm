const { test, expect } = require('@playwright/test');

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': '*',
};
const GROUP = {
  id: 'g1',
  name: 'Python-PRO-02',
  status: 'ACTIVE',
  course: { name: 'Python', price: '100' },
  teacher: { firstName: 'Ali', lastName: 'Valiyev' },
  _count: { enrollments: 3, lessons: 0 },
};
const STUDENT = {
  id: 's1',
  firstName: 'Ali',
  lastName: 'Valiyev',
  phone: '+998900000001',
  status: 'ACTIVE',
  balance: '0.00',
  enrollments: [],
  createdAt: '2026-12-01T09:00:00Z',
};
const TASK = { id: 't1', title: 'Hisobot', status: 'PENDING', dueDate: new Date().toISOString() };
const page1 = (items) => ({ items, meta: { total: items.length, page: 1, limit: 100, totalPages: 1 } });
const REPLIES = {
  '/setup/config': {},
  '/groups': [GROUP],
  '/students': page1([STUDENT]),
  '/payments': page1([{ id: 'p1', amount: '100', method: 'CASH', status: 'PAID', paymentDate: '2026-12-01T09:00:00Z', student: STUDENT }]),
  '/crm/tasks': [TASK],
};

async function open(page, path, { fail = [], theme = 'light' } = {}) {
  await page.addInitScript((mode) => {
    localStorage.setItem('token', 'e2e-token');
    localStorage.setItem('user', JSON.stringify({ id: 'u1', role: 'ADMIN', firstName: 'A' }));
    localStorage.setItem('color-theme', mode);
  }, theme);
  await page.route('**/api/**', (route) => {
    const request = route.request();
    const url = new URL(request.url()).pathname.replace('/api', '');
    const failed = fail.includes(url) || fail.includes(`${request.method()} ${url}`);
    return route.fulfill({
      status: failed ? 500 : 200,
      headers: CORS,
      contentType: 'application/json',
      body: JSON.stringify(failed ? { message: 'Prisma ichki xato' } : (REPLIES[url] ?? [])),
    });
  });
  await page.goto(path);
}

test.describe('Xato va ko\'rinish', () => {
  for (const [path, api] of [
    ['/students', '/students'],
    ['/groups', '/groups'],
    ['/users', '/users'],
    ['/finance', '/payments'],
    ['/payment-stats', '/dashboard/payment-stats'],
  ]) {
    test(`${path}: server xato bersa, foydalanuvchiga bir marta aytiladi`, async ({ page }) => {
      await open(page, path, { fail: [api, '/payments/summary', '/roles'] });
      await expect(page.getByText("Ma'lumot yuklanmadi")).toHaveCount(1);
      await page.waitForTimeout(500);
      await expect(page.getByText("Ma'lumot yuklanmadi")).toHaveCount(1);
      await expect(page.getByText('Prisma')).toHaveCount(0);
    });
  }

  test('vazifa: Saqlash ikki marta bosilsa bitta vazifa yaratiladi', async ({ page }) => {
    await open(page, '/calendar');
    let created = 0;
    await page.route('**/api/crm/tasks', async (route) => {
      if (route.request().method() !== 'POST') return route.fallback();
      created += 1;
      await new Promise((resolve) => setTimeout(resolve, 400));
      return route.fulfill({
        status: 201,
        headers: CORS,
        contentType: 'application/json',
        body: JSON.stringify({ ...TASK, id: `t${created + 1}`, title: "Yig'ilish" }),
      });
    });
    await page.getByRole('button', { name: 'Yangi Topshiriq / Tadbir' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByPlaceholder(/Masalan: Yangi guruh/).fill("Yig'ilish");
    await dialog.getByRole('button', { name: 'Saqlash', exact: true }).dblclick();
    await expect(dialog).toHaveCount(0);
    expect(created).toBe(1);
  });

  test("vazifa: nomi yoki sanasi bo'sh bo'lsa saqlanmaydi, sababi maydon tagida chiqadi", async ({ page }) => {
    const writes = [];
    page.on('request', (request) => request.method() === 'POST' && writes.push(request.url()));
    await open(page, '/calendar');
    await page.getByRole('button', { name: 'Yangi Topshiriq / Tadbir' }).click();
    const dialog = page.getByRole('dialog');
    const save = dialog.getByRole('button', { name: 'Saqlash', exact: true });
    await dialog.getByTitle('Tozalash').click();
    await save.click();
    await expect(dialog.getByText("«Topshiriq / Tadbir nomi» to'ldirilishi shart")).toBeVisible();
    await expect(dialog.getByText("«Sana» to'ldirilishi shart")).toBeVisible();
    expect(writes).toHaveLength(0);

    await dialog.getByRole('button', { name: 'Bekor qilish' }).click();
    await page.getByRole('button', { name: 'Yangi Topshiriq / Tadbir' }).click();
    await expect(dialog.getByText("to'ldirilishi shart")).toHaveCount(0);
  });

  test('vazifa: tanlangan turi serverga ketadi, serverdagi turi oynada chiqadi', async ({ page }) => {
    const writes = [];
    await open(page, '/calendar');
    await page.route(/\/api\/crm\/tasks/, (route) => {
      const request = route.request();
      const task = { ...TASK, type: 'EXAM', description: 'Eski izoh' };
      if (request.method() === 'OPTIONS') return route.fallback();
      const body = request.method() === 'GET' ? [task] : { ...task, ...request.postDataJSON() };
      if (request.method() !== 'GET') writes.push(request.postDataJSON());
      return route.fulfill({ headers: CORS, contentType: 'application/json', body: JSON.stringify(body) });
    });
    await page.reload();
    await page.getByTitle('Tahrirlash').first().click();
    const dialog = page.getByRole('dialog');
    await dialog.getByText('Imtihon / Test').click();
    await page.getByText("To'lov muddati", { exact: true }).last().click();
    await dialog.getByPlaceholder('Tadbir haqida batafsil...').fill('');
    await dialog.getByRole('button', { name: 'Saqlash', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await page.getByRole('button', { name: 'Yangi Topshiriq / Tadbir' }).click();
    await dialog.getByPlaceholder(/Yangi guruh ochilishi/).fill("Yig'ilish");
    await dialog.getByRole('button', { name: 'Saqlash', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    expect(writes).toEqual([
      expect.objectContaining({ title: 'Hisobot', type: 'PAYMENT', description: '' }),
      expect.objectContaining({ title: "Yig'ilish", type: 'TASK' }),
    ]);
  });

  test('vazifa: "Yangi" tugmasi tahrirlangan eski vazifani emas, bo\'sh oynani ochadi', async ({ page }) => {
    await open(page, '/calendar');
    await page.getByTitle('Tahrirlash').first().click();
    const dialog = page.getByRole('dialog');
    const title = dialog.getByPlaceholder(/Yangi guruh ochilishi/);
    await expect(title).toHaveValue('Hisobot');
    await dialog.getByRole('button', { name: 'Bekor qilish' }).click();
    await page.getByRole('button', { name: 'Yangi Topshiriq / Tadbir' }).click();
    await expect(title).toHaveValue('');
    await expect(dialog.getByRole('heading')).toHaveText('Yangi Topshiriq / Tadbir');
  });

  test("vazifa saqlanmasa, xato chiqadi va oyna ochiq qoladi", async ({ page }) => {
    await open(page, '/calendar', { fail: ['POST /crm/tasks'] });
    await page.getByRole('button', { name: 'Yangi Topshiriq / Tadbir' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByPlaceholder(/Yangi guruh ochilishi/).fill('Yangi ish');
    await dialog.getByRole('button', { name: 'Saqlash' }).click();
    await expect(page.getByText('Vazifa saqlanmadi')).toBeVisible();
    await expect(dialog).toBeVisible();
  });

  for (const width of [390, 360]) {
    test(`telefonda (${width}px) tizimdan chiqish mumkin, sahifa yon tomonga siljimaydi`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await open(page, '/courses');
      await page.locator('header').getByRole('button', { name: 'AD' }).click();
      const box = await page.getByText('Tizimdan chiqish').boundingBox();
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(await page.evaluate(() => document.querySelector('header').scrollWidth)).toBeLessThanOrEqual(width);
      await page.keyboard.press('Escape');
      await page.getByTitle('Muassasa / Filialni almashtirish').click();
      const menu = await page.getByText('Muassasalar & Filiallar').boundingBox();
      expect(menu.x).toBeGreaterThanOrEqual(0);
    });
  }

  for (const path of ['/groups', '/courses', '/students', '/finance']) {
    test(`${path}: ortiqcha "Show Modal" tugmasi yo'q`, async ({ page }) => {
      await open(page, path);
      await expect(page.locator('header')).toBeVisible();
      await page.waitForTimeout(500);
      await expect(page.getByText('Show Modal')).toHaveCount(0);
    });
  }

  test("oyna: fokus ichiga o'tadi, Tab chiqib ketmaydi, Esc yopadi va fokus qaytadi", async ({ page }) => {
    await open(page, '/groups');
    const opener = page.getByRole('button', { name: 'Yangi Guruh' });
    await opener.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute('aria-modal', 'true');
    const isInside = () => dialog.evaluate((el) => el.contains(document.activeElement));
    expect(await isInside()).toBe(true);
    for (let i = 0; i < 25; i++) await page.keyboard.press('Tab');
    expect(await isInside()).toBe(true);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(opener).toBeFocused();
  });

  test('grafiklar chiziladi', async ({ page }) => {
    await open(page, '/payment-stats/month/Dek?year=2026-2027');
    await expect(page.locator('.apexcharts-canvas')).toHaveCount(2);
  });

  test("sana o'qiladigan ko'rinishda chiqadi", async ({ page }) => {
    await open(page, '/finance');
    await expect(page.getByText('2026-12-01')).toBeVisible();
    await expect(page.getByText(/M12/)).toHaveCount(0);
  });

  test('guruh kartasidagi "Davomat" tugmasi 1280px da kartadan chiqmaydi', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await open(page, '/groups');
    const button = page.getByRole('link', { name: 'Davomat' }).last();
    await expect(button).toBeVisible();
    const overflow = await button.evaluate((el) => {
      const row = el.parentElement.getBoundingClientRect();
      return el.getBoundingClientRect().right - row.right;
    });
    expect(overflow).toBeLessThanOrEqual(0.5);
  });

  test("tungi rejim: jadval matni och, belgi foni bor, bildirishnoma qorong'i va Lexend", async ({ page }) => {
    await open(page, '/students', { theme: 'dark', fail: ['/setup/organizations'] });
    const styleOf = (locator, name) => locator.evaluate((el, prop) => getComputedStyle(el)[prop], name);
    const cell = page.getByRole('cell').first();
    await expect(cell).toBeVisible();
    expect(await styleOf(cell, 'color')).not.toBe('rgb(0, 0, 0)');
    const toaster = page.locator('[data-sonner-toaster]');
    await expect(toaster).toHaveAttribute('data-sonner-theme', 'dark');
    expect(await styleOf(page.locator('[data-sonner-toast]').first(), 'fontFamily')).toContain('Lexend');
    const badge = await page.evaluate(() => {
      const el = document.createElement('span');
      el.className = 'dark:bg-emerald-950/40';
      document.body.append(el);
      return getComputedStyle(el).backgroundColor;
    });
    expect(badge).toBe('rgba(2, 44, 34, 0.4)');
  });
});
