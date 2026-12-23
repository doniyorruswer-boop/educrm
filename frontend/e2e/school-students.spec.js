const { test, expect } = require('@playwright/test');

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': '*',
};
const GROUPS = [
  { id: 'g1', name: '1-A Sinf', course: { price: '400000.00' } },
  { id: 'g2', name: '2-A Sinf', course: { price: '500000.00' } },
];
const student = (id, firstName, extra = {}) => ({
  id,
  firstName,
  lastName: 'Sinov',
  phone: `+99890000000${id.slice(1)}`,
  status: 'ACTIVE',
  balance: '0.00',
  parentName: null,
  parentPhone: null,
  enrollments: [{ id: `e${id}`, group: GROUPS[0] }],
  createdAt: new Date().toISOString(),
  ...extra,
});

/** Haqiqiy server shakli. `reject` dagi so'rovlar 400 qaytaradi, yozilganlar `writes` ga tushadi. */
async function mockSchool(page, { reject = [], store = {} } = {}) {
  const students = [student('s1', 'Nodir', { balance: '-300000.00' }), student('s2', 'Qarzsiz', { createdAt: '2020-01-01T09:00:00Z' })];
  const writes = [];
  await page.addInitScript((saved) => {
    localStorage.setItem('token', 'e2e-token');
    localStorage.setItem('user', JSON.stringify({ id: 'u1', role: 'ADMIN' }));
    for (const [key, value] of Object.entries(saved)) localStorage.setItem(key, JSON.stringify(value));
  }, store);
  await page.route('**/api/**', (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace('/api', '');
    const reply = (body, status = 200) =>
      route.fulfill({ status, headers: CORS, contentType: 'application/json', body: JSON.stringify(body) });

    if (request.method() !== 'GET') {
      const call = `${request.method()} ${path}`;
      const body = request.postDataJSON();
      if (reject.includes(call)) return reply({ message: 'property x should not exist' }, 400);
      writes.push([call, body]);
      if (call === 'POST /students') students.push(student('s3', body.firstName, { ...body, enrollments: [] }));
      if (call === 'POST /payments') students[0].balance = String(Number(students[0].balance) + body.amount);
      return reply(call === 'POST /students' ? students.at(-1) : {}, 201);
    }
    if (path === '/setup/config') return reply({ businessType: 'SCHOOL', name: 'Maktab' });
    if (path === '/groups') return reply(GROUPS);
    if (path === '/students') {
      const search = url.searchParams.get('search');
      const items = search ? students.filter((s) => s.phone.includes(search)) : students;
      return reply({ items, meta: { total: items.length, page: 1, limit: 100, totalPages: 1 } });
    }
    return reply([]);
  });
  await page.goto('/school/students');
  return writes;
}

const rowOf = (page, name) => page.getByRole('row').filter({ hasText: name });

test.describe("Maktab o'quvchilari", () => {
  test('jadvalda serverdagi o\'quvchilar turadi, namuna o\'quvchilar emas', async ({ page }) => {
    await mockSchool(page);
    await expect(rowOf(page, 'Sinov Nodir')).toContainText(/300\D?000/);
    await expect(rowOf(page, 'Sinov Qarzsiz')).toContainText('1-A Sinf');
    await expect(page.getByRole('row')).toHaveCount(3);
  });

  test("to'lov serverga yoziladi va qarz kamayadi", async ({ page }) => {
    const writes = await mockSchool(page);
    await rowOf(page, 'Nodir').getByTitle("To'lov qabul qilish").click();
    await page.locator('input[type="number"]:visible').fill('300000');
    await page.getByRole('button', { name: "To'lovni tasdiqlash" }).click();
    await expect(page.getByText("to'lov qabul qilindi")).toBeVisible();
    expect(writes).toEqual([['POST /payments', { studentId: 's1', amount: 300000, method: 'CASH' }]]);
    await expect(rowOf(page, 'Nodir')).not.toContainText(/300\D?000/);
  });

  test("server to'lovni rad etsa, qabul qilindi deyilmaydi va oyna yopilmaydi", async ({ page }) => {
    await mockSchool(page, { reject: ['POST /payments'] });
    await rowOf(page, 'Nodir').getByTitle("To'lov qabul qilish").click();
    await page.getByRole('button', { name: "To'lovni tasdiqlash" }).click();
    await expect(page.getByText("To'lov yozilmadi")).toBeVisible();
    await expect(page.getByText("to'lov qabul qilindi")).toHaveCount(0);
    await expect(page.getByRole('button', { name: "To'lovni tasdiqlash" })).toBeVisible();
  });

  test("yangi o'quvchi ota-onasi va sinfi bilan serverga yetib boradi", async ({ page }) => {
    const writes = await mockSchool(page);
    await page.getByRole('button', { name: "Yangi o'quvchi" }).click();
    await page.locator('input[placeholder^="Masalan: Abdullayev"]:visible').fill('Karimov Anvar');
    await page.locator('input[placeholder="+998 (90) 123-45-67"]:visible').fill('+998901112233');
    await page.locator('input[placeholder="Abdullayev Sobir"]:visible').fill('Karimov Sobir');
    await page.locator('select:visible', { hasText: '2-A Sinf' }).last().selectOption('2-A Sinf');
    await page.getByRole('button', { name: "Qo'shish", exact: true }).click();
    await expect(page.getByText("muvaffaqiyatli qo'shildi")).toBeVisible();
    expect(writes).toEqual([
      [
        'POST /students',
        {
          firstName: 'Anvar',
          lastName: 'Karimov',
          phone: '+998901112233',
          parentName: 'Karimov Sobir',
          status: 'ACTIVE',
        },
      ],
      ['POST /groups/g2/students', { studentId: 's3' }],
    ]);
    await expect(rowOf(page, 'Karimov Anvar')).toBeVisible();
  });

  test("server rad etsa, yangi o'quvchi qo'shildi deyilmaydi", async ({ page }) => {
    await mockSchool(page, { reject: ['POST /students'] });
    await page.getByRole('button', { name: "Yangi o'quvchi" }).click();
    await page.locator('input[placeholder^="Masalan: Abdullayev"]:visible').fill('Karimov Anvar');
    await page.locator('input[placeholder="+998 (90) 123-45-67"]:visible').fill('+998901112233');
    await page.getByRole('button', { name: "Qo'shish", exact: true }).click();
    await expect(page.getByText("O'quvchi saqlanmadi")).toBeVisible();
    await expect(page.getByText("muvaffaqiyatli qo'shildi")).toHaveCount(0);
    await expect(rowOf(page, 'Karimov Anvar')).toHaveCount(0);
  });

  test("tahrirda faqat o'zgargan maydon yuboriladi, sinf almashsa ko'chiriladi", async ({ page }) => {
    const writes = await mockSchool(page);
    await rowOf(page, 'Qarzsiz').getByTitle('Tahrirlash').click();
    await page.locator('input[placeholder="F.I.SH"]:visible').fill('Sinov Yangi');
    await page.locator('select:visible', { hasText: '2-A Sinf' }).last().selectOption('2-A Sinf');
    await page.getByRole('button', { name: 'Saqlash' }).click();
    await expect(page.getByText("ma'lumotlari yangilandi")).toBeVisible();
    expect(writes).toEqual([
      ['PUT /students/s2', { firstName: 'Yangi' }],
      ['POST /groups/g1/transfer/g2/students/s2', null],
    ]);
  });

  test("o'chirish rad etilsa, xato chiqadi", async ({ page }) => {
    await mockSchool(page, { reject: ['DELETE /students/s2'] });
    await rowOf(page, 'Qarzsiz').getByTitle("O'chirish").click();
    await page.getByRole('button', { name: /o'chirish/i }).last().click();
    await expect(page.getByText("O'quvchi o'chirilmadi")).toBeVisible();
    await expect(rowOf(page, 'Qarzsiz')).toBeVisible();
  });

  test("brauzerda qolib ketgan o'quvchi yo'qolmaydi, saqlansa serverga boradi", async ({ page }) => {
    const local = {
      id: 'st-sch-1766480000000',
      studentId: '250012345678',
      fullName: 'Qolgan Bola',
      className: '1-A',
      stage: "O'quvchi",
      phone: '+998 (90) 777-77-77',
      debt: 0,
      status: 'Faol',
      createdAt: '2026-12-20',
    };
    const writes = await mockSchool(page, { store: { educrm_school_students_list_v2: [local] } });
    await rowOf(page, 'Qolgan Bola').getByTitle('Tahrirlash').click();
    await page.getByRole('button', { name: 'Saqlash' }).click();
    await expect(page.getByText("ma'lumotlari yangilandi")).toBeVisible();
    expect(writes[0][1]).toMatchObject({ firstName: 'Bola', lastName: 'Qolgan', phone: '+998907777777' });
    await expect(rowOf(page, 'Qolgan Bola')).toHaveCount(1);
  });

  test("sana filtri qo'shilgan kun bo'yicha ishlaydi", async ({ page }) => {
    await mockSchool(page);
    await expect(rowOf(page, 'Nodir')).toBeVisible();
    await page.getByRole('button', { name: 'Bugun', exact: true }).click();
    await expect(rowOf(page, 'Qarzsiz')).toHaveCount(0);
    await expect(rowOf(page, 'Nodir')).toBeVisible();
  });
});
