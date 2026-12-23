const { test, expect } = require('@playwright/test');

const PAGE = '/settings/custom-fields';
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': '*',
};

const BLOOD_GROUP = {
  id: 'f1',
  entityType: 'STUDENT',
  key: 'qon_guruhi',
  label: 'Qon guruhi',
  fieldType: 'SELECT',
  options: ['I', 'II'],
  fieldGroup: 'Tibbiy',
  isRequired: true,
};

// API javoblari shu yerda beriladi: test backend va bazasiz ham ishlaydi
async function openAs(page, role, { fields = [], failLoad = false } = {}) {
  const writes = [];
  await page.addInitScript((userRole) => {
    localStorage.setItem('token', 'e2e-token');
    localStorage.setItem('user', JSON.stringify({ id: 'u1', role: userRole }));
  }, role);

  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const reply = (status, body) =>
      route.fulfill({ status, headers: CORS, contentType: 'application/json', body: JSON.stringify(body) });

    if (!url.pathname.includes('/custom-fields/definitions')) return reply(200, {});
    if (request.method() === 'GET') {
      if (failLoad) return reply(500, { message: 'Server xatosi' });
      return reply(200, fields.filter((f) => f.entityType === url.searchParams.get('entityType')));
    }

    const id = url.pathname.split('/').pop();
    const body = request.postDataJSON();
    writes.push({ method: request.method(), id, body });
    if (request.method() === 'POST') fields.push({ id: 'new', ...body });
    if (request.method() === 'PUT') Object.assign(fields.find((f) => f.id === id), body);
    if (request.method() === 'DELETE') fields.splice(fields.findIndex((f) => f.id === id), 1);
    return reply(200, {});
  });

  await page.goto(PAGE);
  return writes;
}

const input = (page, label) =>
  page.locator('.form-input-component', { hasText: label }).locator('input');

test.describe('Maxsus maydonlar sozlamasi (Custom Fields)', () => {
  test("Ro'yxatli maydon yaratiladi va jadvalda ko'rinadi", async ({ page }) => {
    const writes = await openAs(page, 'ADMIN');
    await expect(page.locator('h1')).toHaveText('Maxsus maydonlar');
    await expect(page.getByText("Bu bo'limda hali maxsus maydon yo'q")).toBeVisible();

    await page.getByRole('button', { name: 'Yangi maydon' }).click();
    await input(page, 'Maydon nomi').fill('Qon guruhi');
    await input(page, 'Tizim kaliti').fill('qon_guruhi');
    await page.locator('.form-select-component').getByText('Matn', { exact: true }).click();
    await page.locator('.form-select-popover').getByText("Ro'yxatdan bitta").click();
    await input(page, 'Variantlar').fill('I, II, , II, III');
    await page.getByRole('button', { name: 'Saqlash' }).click();

    await expect(page.locator('tbody tr')).toContainText(['Qon guruhi']);
    expect(writes).toEqual([
      {
        method: 'POST',
        id: 'definitions',
        body: {
          entityType: 'STUDENT',
          key: 'qon_guruhi',
          label: 'Qon guruhi',
          fieldType: 'SELECT',
          options: ['I', 'II', 'III'],
          fieldGroup: 'Asosiy',
          isRequired: false,
        },
      },
    ]);
  });

  test("Noto'g'ri kalit va yetishmagan variant serverga yuborilmaydi", async ({ page }) => {
    const writes = await openAs(page, 'ADMIN');
    await page.getByRole('button', { name: 'Yangi maydon' }).click();
    await input(page, 'Tizim kaliti').fill('Qon Guruhi');
    await page.locator('.form-select-component').getByText('Matn', { exact: true }).click();
    await page.locator('.form-select-popover').getByText("Ro'yxatdan bitta").click();
    await page.getByRole('button', { name: 'Saqlash' }).click();

    await expect(page.getByText('Maydon nomini kiritish shart')).toBeVisible();
    await expect(page.getByText('Faqat kichik lotin harfi')).toBeVisible();
    await expect(page.getByText('Kamida 2 ta har xil variant kiriting')).toBeVisible();
    expect(writes).toEqual([]);
  });

  test("Tahrirlashda kalit yuborilmaydi, o'chirish tasdiq so'raydi", async ({ page }) => {
    const writes = await openAs(page, 'ADMIN', { fields: [{ ...BLOOD_GROUP }] });
    await page.getByTitle('Tahrirlash').click();
    await expect(input(page, 'Tizim kaliti')).toBeDisabled();
    await input(page, 'Maydon nomi').fill('Qon guruhi (yangi)');
    await page.getByRole('button', { name: 'Saqlash' }).click();
    await expect(page.locator('tbody tr')).toContainText(['Qon guruhi (yangi)']);
    expect(writes[0]).toMatchObject({ method: 'PUT', id: 'f1' });
    expect(Object.keys(writes[0].body).sort()).toEqual(
      ['fieldGroup', 'fieldType', 'isRequired', 'label', 'options']
    );

    await page.getByTitle("O'chirish").click();
    await expect(page.getByText("maydoni o'chirilsinmi?")).toBeVisible();
    expect(writes).toHaveLength(1);
    await page.getByRole('button', { name: "O'chirish", exact: true }).last().click();
    await expect(page.getByText("Bu bo'limda hali maxsus maydon yo'q")).toBeVisible();
    expect(writes[1]).toMatchObject({ method: 'DELETE', id: 'f1' });
  });

  test("Yuklash xatosi bo'sh ro'yxatdan farqlanadi", async ({ page }) => {
    await openAs(page, 'ADMIN', { failLoad: true });
    await expect(page.locator('tbody')).toContainText("Maydonlarni yuklab bo'lmadi");
  });

  test("Ruxsati yo'q xodim sahifaga kira olmaydi", async ({ page }) => {
    await openAs(page, 'TEACHER');
    await expect(page).toHaveURL(/\/403$/);
  });
});
