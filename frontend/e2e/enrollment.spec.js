const { test, expect } = require('@playwright/test');

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': '*',
};
// Backend DTO dagi maydonlar: boshqasi kelsa 400 (forbidNonWhitelisted)
const PAYMENT_FIELDS = ['studentId', 'customerId', 'invoiceId', 'cashboxId', 'amount', 'method',
  'category', 'contractId', 'branchId', 'paymentDate', 'notes'];
const EXISTING = {
  id: 's-old', firstName: 'Bekzod', lastName: 'Rahimov', phone: '+998901112233',
  passportNumber: 'AB1234567', gender: 'FEMALE', status: 'ACTIVE', balance: '0.00', enrollments: [],
};
const LEADS = [
  { id: 'l1', fullName: 'Ali Karimov', status: 'NEW', phone: '+998900000001', createdAt: '2026-12-01T09:00:00Z' },
  { id: 'l2', fullName: 'Ali Valiyev', status: 'NEW', phone: '+998900000002', createdAt: '2026-12-02T09:00:00Z' },
];

/** Yozuvlarni saqlaydigan soxta server. failPayments: shuncha to'lov so'rovi rad etiladi. */
async function mockServer(page, { failPayments = 0, failStudents = false } = {}) {
  const db = { paymentRequests: 0, students: [{ ...EXISTING }], payments: [], updates: [], leadUpdates: [], groupAdds: [] };
  let paymentFailures = failPayments;
  await page.addInitScript(() => {
    localStorage.setItem('token', 'e2e-token');
    localStorage.setItem('user', JSON.stringify({ id: 'u1', role: 'ADMIN' }));
  });
  await page.route('**/api/**', (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace('/api', '');
    const method = request.method();
    const reply = (body, status = 200) =>
      route.fulfill({ status, headers: CORS, contentType: 'application/json', body: JSON.stringify(body) });
    if (method === 'OPTIONS') return reply({});
    const body = method === 'GET' ? null : request.postDataJSON();

    if (path === '/students' && method === 'GET') {
      const search = url.searchParams.get('search') || '';
      const items = db.students.filter((s) => s.phone.includes(search));
      return reply({ items, meta: { total: items.length, page: 1, limit: 100, totalPages: 1 } });
    }
    if (path === '/students' && method === 'POST') {
      if (failStudents) return reply({ message: ['email must be an email'] }, 400);
      if (db.students.some((s) => s.phone === body.phone)) return reply({ message: 'mavjud' }, 409);
      const student = { id: `s-new-${db.students.length}`, balance: '0.00', enrollments: [], ...body };
      db.students.push(student);
      return reply(student, 201);
    }
    if (path.startsWith('/students/') && method === 'PUT') {
      db.updates.push(body);
      return reply({ ...EXISTING, ...body });
    }
    if (path === '/payments' && method === 'POST') {
      db.paymentRequests += 1;
      const unknown = Object.keys(body).filter((key) => !PAYMENT_FIELDS.includes(key));
      if (unknown.length) return reply({ message: unknown.map((k) => `property ${k} should not exist`) }, 400);
      if (!db.students.some((s) => s.id === body.studentId)) return reply({ message: 'Talaba topilmadi' }, 400);
      if (paymentFailures > 0) {
        paymentFailures -= 1;
        return reply({ message: 'Internal server error' }, 500);
      }
      db.payments.push(body);
      return reply({ id: `p${db.payments.length}`, ...body }, 201);
    }
    if (path.startsWith('/payments/') && method === 'PUT') {
      db.updates.push(body);
      return reply(body);
    }
    if (path === '/payments') return reply({ items: [{ id: 'p-old', amount: '500000.00', method: 'CASH' }], meta: { totalPages: 1 } });
    if (path === '/groups/g1/students' && method === 'POST') {
      db.groupAdds.push(body.studentId);
      return reply({ id: 'en1' }, 201);
    }
    if (path === '/groups') return reply([{ id: 'g1', name: 'Python-1', courseId: 'c1', course: { name: 'Python' } }]);
    if (path === '/leads') return reply(LEADS);
    if (path.startsWith('/leads/') && method === 'PUT') {
      db.leadUpdates.push({ id: path.split('/')[2], ...body });
      return reply({ id: path.split('/')[2], ...body });
    }
    if (path === '/courses') return reply([{ id: 'c1', name: 'Python', price: '850000.00' }]);
    if (path === '/notifications') return reply({ unreadCount: 0, items: [] });
    return reply(path === '/setup/config' ? {} : []);
  });
  return db;
}

const wizard = (page) => page.locator('.modal-window');
const save = (page) => wizard(page).getByRole('button', { name: 'Saqlash va Qabul Qilish' });

const next = (page) => wizard(page).getByRole('button', { name: 'Keyingisi' });

async function pickBirthDate(page) {
  await wizard(page).getByText('Sanani tanlang').first().click();
  await page.getByRole('button', { name: 'Bugun', exact: true }).click();
}

async function fillWizard(page, { firstName = 'Dilnoza', lastName = 'Saidova', phone, openIt = true }) {
  if (openIt) {
    await page.goto('/students');
    await page.getByRole('button', { name: /Yangi .* Qo'shish/ }).click();
  }
  await wizard(page).getByPlaceholder('Familiyasini kiriting').fill(lastName);
  await wizard(page).getByPlaceholder('Ismini kiriting', { exact: true }).fill(firstName);
  await wizard(page).getByPlaceholder('+998 90 123 45 67').first().fill(phone);
  await pickBirthDate(page);
  await next(page).click();
  await wizard(page).getByText('Tanlang...').first().click();
  await page.getByText('Python', { exact: true }).last().click();
  await next(page).click();
  await next(page).click();
}

test.describe("O'quvchi qabul qilish: to'lov yo'qolmaydi", () => {
  test("Yangi o'quvchining boshlang'ich to'lovi serverga yoziladi", async ({ page }) => {
    const db = await mockServer(page);
    await fillWizard(page, { phone: '+998935550001' });
    await wizard(page).getByPlaceholder('Masalan: 3 200 000').fill('700000');
    await save(page).click();
    await expect(page.getByText("safiga muvaffaqiyatli qo'shildi")).toBeVisible();
    expect(db.payments).toEqual([expect.objectContaining({ studentId: 's-new-1', amount: 700000 })]);
  });

  test("Telefoni bazada bor o'quvchi: tasdiqdan keyin yangi to'lov unga yoziladi, ma'lumoti o'zgarmaydi", async ({ page }) => {
    const db = await mockServer(page);
    await fillWizard(page, { firstName: 'Bekzod', phone: EXISTING.phone });
    await wizard(page).getByPlaceholder('Masalan: 3 200 000').fill('650000');
    await save(page).click();
    await expect(page.getByText('Bekzod Rahimov').last()).toBeVisible();
    expect(db.payments).toHaveLength(0);
    await page.getByRole('button', { name: "Shu o'quvchiga yozish" }).click();
    await expect(wizard(page)).toHaveCount(0);
    expect(db.payments).toEqual([expect.objectContaining({ studentId: 's-old', amount: 650000 })]);
    expect(db.updates).toHaveLength(0);
    expect(db.students).toHaveLength(1);
  });

  test("To'lov rad etilsa xato chiqadi, qayta urinishda o'quvchi va to'lov bittadan yoziladi", async ({ page }) => {
    const db = await mockServer(page, { failPayments: 1 });
    await fillWizard(page, { phone: '+998935550002' });
    await save(page).click();
    await expect(page.getByText("lekin to'lov yozilmadi")).toBeVisible();
    await expect(page.getByText("safiga muvaffaqiyatli qo'shildi")).toHaveCount(0);
    await save(page).click();
    await expect(page.getByText("safiga muvaffaqiyatli qo'shildi")).toBeVisible();
    expect(db.students).toHaveLength(2);
    expect(db.payments).toHaveLength(1);
  });

  test("O'quvchi rad etilsa xato chiqadi, brauzerda soxta o'quvchi qolmaydi", async ({ page }) => {
    const db = await mockServer(page, { failStudents: true });
    await fillWizard(page, { phone: '+998935550003' });
    await save(page).click();
    await expect(page.getByText("O'quvchi saqlanmadi")).toBeVisible();
    await expect(wizard(page)).toBeVisible();
    expect(db.payments).toHaveLength(0);
    expect(await page.evaluate(() => localStorage.getItem('educrm_students_store'))).toBeNull();
  });

  test("To'lov belgisi olib tashlansa to'lov yozilmaydi", async ({ page }) => {
    const db = await mockServer(page);
    await fillWizard(page, { phone: '+998935550004' });
    await wizard(page).locator('input[type="checkbox"]:visible').uncheck();
    await save(page).click();
    await expect(page.getByText("safiga muvaffaqiyatli qo'shildi")).toBeVisible();
    expect(db.paymentRequests).toBe(0);
  });

  test("Oyna qayta ochilganda avvalgi o'quvchining pasporti qolmaydi", async ({ page }) => {
    await mockServer(page);
    await page.goto('/students');
    const openButton = page.getByRole('button', { name: /Yangi .* Qo'shish/ });
    await openButton.click();
    await wizard(page).getByPlaceholder('Masalan: AB 1234567').fill('AA7654321');
    await wizard(page).getByRole('button', { name: 'Bekor qilish' }).click();
    await openButton.click();
    await expect(wizard(page).getByPlaceholder('Masalan: AB 1234567')).toHaveValue('');
  });

  test("Lid qabul qilinsa faqat o'sha lid yangilanadi, pasport o'ylab topilmaydi", async ({ page }) => {
    const db = await mockServer(page);
    await page.goto('/leads');
    const card = page.locator('[draggable="true"]', { hasText: 'Ali Valiyev' });
    await card.getByRole('button', { name: /Qabul|O'quvchi/ }).click();
    await pickBirthDate(page);
    for (let i = 0; i < 3; i++) await next(page).click();
    await save(page).click();
    await expect(page.getByText('muvaffaqiyatli qabul qilindi')).toBeVisible();
    expect(db.leadUpdates.map((l) => l.id)).toEqual(['l2']);
    expect(db.students.at(-1).passportNumber).toBeUndefined();
    expect(db.payments).toHaveLength(1);
  });
});
