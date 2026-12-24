const { test, expect } = require('@playwright/test');

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': '*',
};
const SCHOOL_CLASS = /\b\d{1,2}-[A-G]\b/;
const PAGES = [
  '/',
  '/school/classes',
  '/school/classes/kamalak-guruhi',
  '/school/levels',
  '/school/students',
  '/school/parents',
  '/school/dropped',
  '/education/schedule',
  '/education/schedule/class/kamalak-guruhi',
  '/education/replace-teacher',
  '/education/gradebook',
  '/education/final-grades',
  '/education/academic-actions',
];

async function openAs(page, businessType, path, stored = {}) {
  const organization = { id: 'o1', name: 'Sinov', businessType };
  await page.addInitScript((saved) => {
    localStorage.setItem('token', 'e2e-token');
    localStorage.setItem('user', JSON.stringify({ id: 'u1', role: 'ADMIN' }));
    for (const [key, value] of Object.entries(saved)) {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(value));
    }
  }, stored);
  await page.route('**/api/**', (route) => {
    const url = new URL(route.request().url()).pathname;
    const body = url.endsWith('/setup/status') ? { isSetupCompleted: true, businessType, organization } : [];
    return route.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: JSON.stringify(body) });
  });
  const ready = page.waitForResponse('**/setup/status');
  await page.goto(path);
  await ready;
}

/** Sahifaning o'zi va ochiladigan ro'yxatlardagi matn (menyusiz). */
const pageText = (page) =>
  page.evaluate(() => {
    const root = document.querySelector('#app').cloneNode(true);
    root.querySelectorAll('aside, nav, .sidebar, script').forEach((el) => el.remove());
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const texts = [];
    while (walker.nextNode()) texts.push(walker.currentNode.nodeValue);
    return texts.join(' ');
  });

for (const path of PAGES) {
  test(`bog'chada maktab sinflari chiqmaydi: ${path}`, async ({ page }) => {
    await openAs(page, 'KINDERGARTEN', path);
    await expect(page.locator('h1, h2, h3').first()).toBeVisible();
    await expect.poll(() => pageText(page)).not.toMatch(SCHOOL_CLASS);
    const text = await pageText(page);
    expect(text).not.toMatch(/\bsinf/i);
    expect(text).not.toMatch(/fizika|kimyo|algebra|olimpiada|chorak|attestatsiya/i);
    if (path !== '/') expect(text).not.toMatch(/o'quvchi/i);
  });
}

test("bog'cha to'garaklari bog'cha guruhlaridan yig'iladi", async ({ page }) => {
  await openAs(page, 'KINDERGARTEN', '/school/levels');
  await expect(page.getByRole('cell', { name: /guruhi/ }).first()).toBeVisible();
  await page.getByText('Tarkib').first().click();
  await expect(page.getByPlaceholder(/guruhi bo'yicha/)).toBeVisible();
  await expect.poll(() => pageText(page)).not.toMatch(SCHOOL_CLASS);
  await page.reload();
  await page.getByRole('button', { name: 'Yangi daraja guruhi' }).click();
  await expect(page.getByRole('checkbox', { name: 'Kamalak guruhi' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: '5-A' })).toHaveCount(0);
});

test("bog'cha ota-onalari va chetlatish oynasi bog'cha bolalarini ko'rsatadi", async ({ page }) => {
  await openAs(page, 'KINDERGARTEN', '/school/parents');
  await expect(page.getByText('Kamalak guruhi').first()).toBeVisible();
  await page.goto('/school/dropped');
  await page.getByRole('button', { name: /chetlatish/i }).first().click();
  await expect(page.locator('option', { hasText: 'Kamalak guruhi' }).first()).toBeAttached();
  await expect.poll(() => pageText(page)).not.toMatch(SCHOOL_CLASS);
});

test("bog'cha maktabning brauzerdagi yozuvlariga tegmaydi", async ({ page }) => {
  const mine = [{ id: 'lvl-9999', name: 'Mening guruhim', subject: 'Kimyo', teacherName: 'A', level: 'Olimpiada', sources: ['9-A'], capacity: 5, enrolledCount: 1, isLevelOnly: true, isArchived: false }];
  await openAs(page, 'KINDERGARTEN', '/school/levels', { educrm_level_groups_data: mine });
  await expect(page.getByRole('cell', { name: /guruhi/ }).first()).toBeVisible();
  await expect(page.getByText('Mening guruhim')).toHaveCount(0);
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('educrm_level_groups_data')));
  expect(stored).toEqual(mine);
});

test("bog'cha namunasida ota-ona logini takrorlanmaydi", async ({ page }) => {
  await openAs(page, 'KINDERGARTEN', '/school/parents');
  await expect(page.getByText('Kamalak guruhi').first()).toBeVisible();
  const logins = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('crm_school_parents_v1_KINDERGARTEN')).map((p) => p.login)
  );
  expect(new Set(logins).size).toBe(logins.length);
});

test('maktab jadvalida har chorak bir marta chiqadi', async ({ page }) => {
  await openAs(page, 'SCHOOL', '/education/schedule');
  await expect(page.getByRole('button', { name: /-CHORAK$/ })).toHaveText(['1', '2', '3', '4', '5'].map((n) => `${n}-CHORAK`));
});

test("bog'cha baholar jurnalida tanlangan guruhning tarbiyachisi chiqadi", async ({ page }) => {
  await openAs(page, 'KINDERGARTEN', '/education/gradebook');
  await expect(page.getByText('Tarbiyachi: Nigora Azimova')).toBeVisible();
  await page.locator('select').first().selectOption('Bilimdon guruhi');
  await expect(page.getByText("Tarbiyachi: Nilufar Yo'ldosheva")).toBeVisible();
});

for (const path of ['/school/levels', '/school/parents', '/school/dropped', '/education/schedule', '/education/gradebook', '/education/academic-actions']) {
  test(`maktabda sinflar joyida qoladi: ${path}`, async ({ page }) => {
    await openAs(page, 'SCHOOL', path);
    await expect.poll(() => pageText(page)).toMatch(SCHOOL_CLASS);
    expect(await pageText(page)).toMatch(/sinf/i);
  });
}
