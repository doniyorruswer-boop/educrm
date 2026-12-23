const { test, expect } = require('@playwright/test');

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': '*',
};
const org = (id, name, businessType) => ({ id, name, slug: id, businessType, primaryColor: '#4F46E5' });
const MINE = org('org1', 'Mening Markazim', 'COURSE_CENTER');
const OTHER = org('org2', 'Ikkinchi Maktab', 'SCHOOL');
const config = (organization) => ({
  isSetupCompleted: true,
  businessType: organization.businessType,
  organization,
  enabledModules: ['STUDENTS', 'GROUPS', 'FINANCE', 'LEADS', 'COURSES', 'ATTENDANCE'],
  features: {},
  terminology: {},
});

async function mockServer(page, { role = 'SUPER_ADMIN', switchFails = false } = {}) {
  const calls = [];
  await page.addInitScript((userRole) => {
    if (localStorage.getItem('token')) return;
    localStorage.setItem('token', 'token-org1');
    localStorage.setItem('userRole', userRole);
    localStorage.setItem('user', JSON.stringify({ id: 'u1', role: userRole }));
    // Eski seansdan qolgan begona tashkilot
    localStorage.setItem('organization', JSON.stringify({ id: 'org9', name: 'Begona Markaz' }));
    localStorage.setItem('businessType', 'KINDERGARTEN');
  }, role);
  await page.route('**/api/**', (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace('/api', '');
    const headers = request.headers();
    calls.push({ path, token: headers.authorization, org: headers['x-organization-id'] });
    const reply = (body, status = 200) =>
      route.fulfill({ status, headers: CORS, contentType: 'application/json', body: JSON.stringify(body) });
    if (request.method() === 'OPTIONS') return reply({});
    const current = headers.authorization === 'Bearer token-org2' ? OTHER : MINE;
    if (path === '/setup/status') return reply(config(current));
    if (path === '/setup/organizations') return reply(role === 'SUPER_ADMIN' ? [MINE, OTHER] : [MINE]);
    if (path === '/setup/switch/org2') {
      return switchFails
        ? reply({ statusCode: 500, message: 'Internal: relation "x" does not exist' }, 500)
        : reply({ ...config(OTHER), accessToken: 'token-org2', refreshToken: 'refresh-org2' }, 201);
    }
    if (path === '/notifications') return reply({ unreadCount: 0, items: [] });
    return reply([]);
  });
  return calls;
}

const switcher = (page, name) => page.locator('header').getByRole('button', { name }).first();

test.describe('Tashkilot tokendan aniqlanadi', () => {
  test('begona tashkilot sarlavhada yuborilmaydi va ekranda qolmaydi', async ({ page }) => {
    const calls = await mockServer(page);
    await page.goto('/courses');
    await expect(switcher(page, 'Mening Markazim')).toBeVisible();
    await expect(page.getByText('Begona Markaz')).toHaveCount(0);
    expect(calls.length).toBeGreaterThan(0);
    expect(calls.filter((c) => c.org)).toEqual([]);
    expect(await page.evaluate(() => localStorage.getItem('businessType'))).toBe('COURSE_CENTER');
  });

  test('tashkilot almashtirilsa yangi token ishlatiladi', async ({ page }) => {
    const calls = await mockServer(page);
    await page.goto('/courses');
    await switcher(page, 'Mening Markazim').click();
    await page.getByRole('button', { name: /Ikkinchi Maktab/ }).click();
    await expect(switcher(page, 'Ikkinchi Maktab')).toBeVisible();
    await expect.poll(() => calls.at(-1).token).toBe('Bearer token-org2');
    expect(await page.evaluate(() => localStorage.getItem('refreshToken'))).toBe('refresh-org2');
  });

  test("almashtirish o'tmasa eski tashkilot qoladi va tushunarli xabar chiqadi", async ({ page }) => {
    await mockServer(page, { switchFails: true });
    await page.goto('/courses');
    await switcher(page, 'Mening Markazim').click();
    await page.getByRole('button', { name: /Ikkinchi Maktab/ }).click();
    await expect(page.locator('[data-sonner-toast]')).toContainText('almashtirib');
    await expect(page.locator('[data-sonner-toast]')).not.toContainText('relation');
    await expect(switcher(page, 'Mening Markazim')).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('token'))).toBe('token-org1');
  });

  test("yangi muassasa qo'shish faqat bosh administratorga ko'rinadi", async ({ page }) => {
    await mockServer(page, { role: 'ADMIN' });
    await page.goto('/courses');
    await switcher(page, 'Mening Markazim').click();
    await expect(page.getByText('Muassasalar & Filiallar')).toBeVisible();
    await expect(page.getByText("Yangi Muassasa / Filial qo'shish")).toHaveCount(0);
  });

  test("ustoz maoshlar sahifasini ko'rmaydi", async ({ page }) => {
    await mockServer(page, { role: 'TEACHER' });
    await page.goto('/courses');
    await expect(page.locator('a[href="/courses"]').first()).toBeVisible();
    await expect(page.locator('a[href="/employees"]')).toBeHidden();
    await page.goto('/employees');
    await expect(page).toHaveURL(/\/403/);
  });
});

test("muassasa qo'shish oynasi tayyor parolsiz ochiladi va faqat server biladigan maydonlarni yuboradi", async ({ page }) => {
  await mockServer(page);
  let sent;
  await page.route('**/api/setup/initialize', (route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 200, headers: CORS });
    sent = route.request().postDataJSON();
    return route.fulfill({
      status: 201,
      headers: CORS,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, accessToken: 'token-org2', refreshToken: 'refresh-org2', organization: OTHER }),
    });
  });
  await page.goto('/setup');
  for (let step = 1; step < 5; step++) await page.getByRole('button', { name: 'Keyingisi' }).click();
  const password = page.locator('input[type="password"]');
  await expect(password).toHaveValue('');
  await password.fill('yangi-parol');
  await page.getByPlaceholder('+998901234567').fill('+998901112233');
  await page.locator('button', { hasText: /Ishga tushirish/i }).click();
  await expect.poll(() => sent).toBeTruthy();
  expect(sent).not.toHaveProperty('seedDemoData');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('refreshToken'))).toBe('refresh-org2');
});
