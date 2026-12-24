const { readFileSync } = require('node:fs');

const { test, expect } = require('@playwright/test');

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': '*',
};
const LEADS_STORE = 'educrm_leads_store_COURSE_CENTER';

// 101 ta: server bir sahifada ko'pi bilan 100 ta beradi. Balans matn bo'lib keladi (Prisma Decimal)
const STUDENTS = Array.from({ length: 101 }, (_, i) => ({
  id: `s${i}`,
  firstName: `Ism${i}`,
  lastName: 'Sinov',
  phone: i < 2 ? '+998900000000' : `+99890${1000000 + i}`,
  status: 'ACTIVE',
  balance: i === 0 ? '-500000.00' : '10000.00',
  enrollments: [],
}));
const PAYMENTS = Array.from({ length: 101 }, (_, i) => ({
  id: `p${i}`,
  amount: '100000.00',
  method: 'CASH',
  status: 'PAID',
  receiptNumber: `CHK-${i}`,
  paymentDate: '2026-12-01T09:00:00Z',
  student: { id: 's0', firstName: 'Ism0', lastName: 'Sinov', phone: '+998900000000' },
}));
const PAYMENT_STATS = {
  totalDebt: 500000,
  debtorsCount: 1,
  months: [
    { key: 'Dek', name: 'Dekabr', year: '2026-2027', plan: 20000000, fact: 10100000, percent: 51 },
  ],
  classes: [
    {
      id: 'g1',
      name: 'Python-1',
      courseName: 'Python',
      teacherName: 'Ali Valiyev',
      studentsCount: 20,
      plan: 20000000,
      fact: 10100000,
      debt: 500000,
      percent: 51,
    },
  ],
  debtors: [
    {
      studentId: 's0',
      studentName: 'Ism0 Sinov',
      className: 'Python-1',
      debtAmount: 500000,
      parentName: null,
      parentPhone: '+998900000000',
    },
  ],
};
const lead = (id, fullName, status, extra = {}) => ({
  id,
  fullName,
  status,
  phone: `+99891000000${id.slice(1)}`,
  amount: null,
  source: 'Instagram',
  organizationId: 'org1',
  stage: null,
  course: { id: 'c1', name: 'Python' },
  createdAt: '2026-12-01T09:00:00Z',
  ...extra,
});
const LEADS = [
  lead('l1', 'Yangi Lid', 'NEW'),
  lead('l2', "Bog'langan Lid", 'CONTACTED', { stage: { id: 'x', name: 'Aloqa' } }),
  lead('l3', 'Qabul Qilingan', 'ENROLLED', { amount: '900000.00' }),
  lead('l4', "Yo'qotilgan Lid", 'LOST'),
];

function paged(items, params) {
  const limit = Math.min(Number(params.get('limit')) || 50, 100);
  const page = Number(params.get('page')) || 1;
  return {
    items: items.slice((page - 1) * limit, page * limit),
    meta: { total: items.length, page, limit, totalPages: Math.ceil(items.length / limit) },
  };
}

// Javoblar haqiqiy backend shaklida: noma'lum parametr 400 qaytaradi (forbidNonWhitelisted)
async function mockServer(
  page,
  { notifications = [], store = {}, failWrites = false, failStats = false, requests = [] } = {}
) {
  const leads = structuredClone(LEADS);
  await page.addInitScript((saved) => {
    localStorage.setItem('token', 'e2e-token');
    localStorage.setItem('user', JSON.stringify({ id: 'u1', role: 'ADMIN' }));
    for (const [key, value] of Object.entries(saved)) {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(value));
    }
  }, store);

  await page.route('**/api/**', (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace('/api', '');
    const reply = (body, status = 200) =>
      route.fulfill({ status, headers: CORS, contentType: 'application/json', body: JSON.stringify(body) });
    const rejects = (name) => url.searchParams.has(name);
    requests.push(`${route.request().method()} ${path}${url.search}`);

    if (path === '/students') return reply(paged(STUDENTS, url.searchParams));
    if (path === '/payments') return reply(paged(PAYMENTS, url.searchParams));
    if (path === '/dashboard/payment-stats') {
      return failStats ? reply({ message: 'xato' }, 500) : reply(PAYMENT_STATS);
    }
    if (path === '/payments/summary') {
      return reply({ totalIncome: '10100000', monthlyIncome: '2500000', debtorsCount: 1, debtors: [] });
    }
    if (path.startsWith('/data-transfer/import')) {
      const body = route.request().postDataJSON();
      if (path.endsWith('/preview')) {
        const rows = body.csvContent.trim().split('\n').slice(1).map((line) => line.split(','));
        const validRows = rows.filter((row) => row[2]).map((row) => ({ fullName: `${row[0]} ${row[1]}`, phone: row[2] }));
        const errors = rows.flatMap((row, i) => (row[2] ? [] : [{ row: i + 1, error: 'Telefon raqami kiritilmagan' }]));
        return reply({ validCount: validRows.length, invalidCount: errors.length, errors, validRows }, 201);
      }
      if (failWrites) return reply({ message: 'xato' }, 500);
      body.rows.forEach((row, i) => leads.push(lead(`l${6 + i}`, row.fullName, 'NEW', { phone: row.phone })));
      return reply({ importedCount: body.rows.length }, 201);
    }
    if (path.startsWith('/leads') && route.request().method() !== 'GET') {
      const body = route.request().postDataJSON();
      if (failWrites || (body && 'organizationId' in body)) return reply({ message: ['rad etildi'] }, 400);
      leads.push(lead('l5', body.fullName, body.status, { phone: body.phone }));
      return reply(leads.at(-1), 201);
    }
    if (path === '/leads') return rejects('orgId') ? reply({ message: ['orgId'] }, 400) : reply(leads);
    if (path === '/notifications') {
      return rejects('limit')
        ? reply({ message: ['limit'] }, 400)
        : reply({ unreadCount: notifications.filter((n) => !n.readAt).length, items: notifications });
    }
    if (path === '/courses') {
      return reply([
        { id: 'c1', name: 'Python', price: '1000000.00' },
        { id: 'c2', name: 'IELTS', price: '500000.00' },
      ]);
    }
    return reply(path === '/setup/config' ? {} : []);
  });
}

const digits = async (locator) => (await locator.innerText()).replace(/[^\d-]/g, '');
const card = (page, title) => page.locator('.stats-card-component', { hasText: title }).locator('h3');

test.describe("Serverdagi ma'lumot sahifada ko'rinadi", () => {
  test("O'quvchilar: 100 dan ortig'i ham yuklanadi, balans to'g'ri qo'shiladi", async ({ page }) => {
    await mockServer(page);
    await page.goto('/students');
    await expect(page.getByText('101 ta').first()).toBeVisible();
    // 100 ta o'quvchida 10 000 dan, bittasida -500 000
    expect(await digits(card(page, 'Umumiy Balans'))).toBe('500000');
  });

  test("Lidlar sahifasi ochilgach o'quvchilar soni o'zgarmaydi", async ({ page }) => {
    await mockServer(page, {
      store: {
        educrm_students_store: [
          { id: 's-deleted', firstName: "O'chirilgan", phone: '+998991112233', balance: 700000 },
          { id: 'student-1', firstName: 'Yuborilmagan', phone: '+998994445566', balance: 0 },
        ],
      },
    });
    await page.goto('/leads');
    await expect(page.getByText('Qabul Qilingan').first()).toBeVisible();
    await page.goto('/students');
    // 101 ta serverdan, bittasi serverga yetib bormagan
    await expect(page.getByText('102 ta').first()).toBeVisible();
    await expect(page.getByText('Yuborilmagan')).toBeVisible();
    await expect(page.getByText("O'chirilgan")).toHaveCount(0);
  });

  test("Moliya: summa va barcha to'lovlar serverdan olinadi", async ({ page }) => {
    await mockServer(page);
    await page.goto('/finance');
    await expect(page.getByText('CHK-0', { exact: true })).toBeVisible();
    await expect(page.getByText(/Jami: 101 ta/)).toBeVisible();
    expect(await digits(card(page, 'Jami Kassa Tushumi'))).toBe('10100000');
    expect(await digits(card(page, 'Joriy Oy Tushumi'))).toBe('2500000');
    expect(await digits(card(page, "Qarzdor O'quvchilar"))).toBe('1');
  });

  test('Lidlar: holat serverdan olinadi, eskirgan nusxa ustun kelmaydi', async ({ page }) => {
    await mockServer(page, {
      store: {
        [LEADS_STORE]: [
          { id: 'l1', fullName: 'Yangi Lid', stage: 'ENROLLED', status: 'ENROLLED', fromServer: true },
          { id: 'l9', fullName: "Serverda O'chirilgan", stage: 'NEW', status: 'NEW', fromServer: true },
          { id: 'lead-1', fullName: 'Lokal Lid', phone: '+998935556677', stage: 'NEW', status: 'NEW' },
        ],
      },
    });
    await page.goto('/leads');
    await expect(page.getByText('Lokal Lid')).toBeVisible();
    await expect(page.getByText("Bog'langan Lid")).toBeVisible();
    await expect(page.getByText("Serverda O'chirilgan")).toHaveCount(0);
    // Yo'qotilgan lid bor bo'lsa, unga ustun ham chiqadi
    await expect(page.getByText("Yo'qotilgan Lid")).toBeVisible();
    await expect(page.getByText("Yo'qotilgan", { exact: true }).first()).toBeVisible();
    const stages = await page.evaluate((key) => {
      const saved = JSON.parse(localStorage.getItem(key));
      return Object.fromEntries(saved.map((l) => [l.fullName, l.stage]));
    }, LEADS_STORE);
    expect(stages).toMatchObject({ 'Yangi Lid': 'NEW', "Bog'langan Lid": 'CONTACTED', 'Lokal Lid': 'NEW' });
  });

  test('Yangi lid serverga yetib boradi va sahifa yangilangach ham turadi', async ({ page }) => {
    await mockServer(page, { store: { organization: { id: 'org1' } } });
    await page.goto('/leads');
    await page.getByRole('button', { name: 'Yangi Lid', exact: true }).click();
    await page.locator('input[placeholder="Bekzod"]:visible').fill('Sinov');
    await page.locator('input[placeholder="Rahimov"]:visible').fill('Odam');
    await page.locator('input[placeholder="+998901234567"]:visible').fill('+998935550011');
    await page.getByRole('dialog').getByText('Tanlang...').click();
    await page.getByText('Python', { exact: true }).last().click();
    await page.getByRole('button', { name: 'Saqlash', exact: true }).click();
    await expect(page.getByText('Yangi lid muvaffaqiyatli saqlandi!')).toBeVisible();
    await page.evaluate((key) => localStorage.removeItem(key), LEADS_STORE);
    await page.reload();
    await expect(page.getByText('Sinov Odam')).toBeVisible();
  });

  test("Lidni ko'chirish saqlanmasa, lid joyiga qaytadi va xato ko'rinadi", async ({ page }) => {
    await mockServer(page, { failWrites: true });
    await page.goto('/leads');
    const card = page.locator('[draggable="true"]', { hasText: 'Yangi Lid' });
    await card.dragTo(page.locator('[draggable="true"]', { hasText: "Bog'langan Lid" }));
    await expect(page.getByText('Lid bosqichi saqlanmadi')).toBeVisible();
    await expect(page.getByText("bosqichiga o'tkazildi")).toHaveCount(0);
  });

  const importFile = async (page, name, content) => {
    await page.goto('/leads');
    await page.getByRole('button', { name: 'Import', exact: true }).click();
    await page.locator('input[type="file"]').first().setInputFiles({ name, mimeType: 'text/csv', buffer: Buffer.from(content) });
    await page.getByRole('button', { name: 'Saqlash', exact: true }).click();
  };
  const CSV = 'Ism,Familiya,Telefon\nOlim,Fayldan,+998935550077\nXato,Qator,';

  test("Import: fayldagi lidlar serverga boradi, xato qator aytiladi", async ({ page }) => {
    await mockServer(page);
    await importFile(page, 'lidlar.csv', CSV);
    await expect(page.getByText("1 ta lid qo'shildi")).toBeVisible();
    await expect(page.getByText('2-qator: Telefon raqami kiritilmagan')).toBeVisible();
    await expect(page.getByText('Olim Fayldan')).toBeVisible();
    await expect(page.getByText('Jasur Bekmurodov')).toHaveCount(0);
  });

  test("Import: server saqlamasa yoki fayl CSV bo'lmasa, muvaffaqiyat deyilmaydi", async ({ page }) => {
    await mockServer(page, { failWrites: true });
    await importFile(page, 'lidlar.csv', CSV);
    await expect(page.getByText('Lidlar import qilinmadi')).toBeVisible();
    await expect(page.getByText('Olim Fayldan')).toHaveCount(0);
    await importFile(page, 'lidlar.xlsx', 'PK');
    await expect(page.getByText('CSV qilib saqlang')).toBeVisible();
  });

  test("Qo'ng'iroqcha: serverdagi xabar chiqadi, namuna xabarlar yo'q", async ({ page }) => {
    const notifications = [
      { id: 'n1', title: "Dars ko'chirildi", body: 'Ertaga 10:00', channel: 'IN_APP', createdAt: '2026-12-23T05:00:00Z', readAt: null },
    ];
    await mockServer(page, { notifications });
    await page.goto('/courses');
    await page.getByTitle('Bildirishnomalar').click();
    await expect(page.getByText("Dars ko'chirildi")).toBeVisible();
    await expect(page.getByTitle('Bildirishnomalar').locator('.bg-red-500')).toBeVisible();
  });

  test("Qo'ng'iroqcha: xabar yo'q bo'lsa bo'sh holat ko'rinadi", async ({ page }) => {
    await mockServer(page);
    await page.goto('/courses');
    await page.getByTitle('Bildirishnomalar').click();
    await expect(page.getByText('Yangi bildirishnomalar mavjud emas')).toBeVisible();
    await expect(page.getByTitle('Bildirishnomalar').locator('.bg-red-500')).toHaveCount(0);
  });

  test("Oy sahifasi: guruh, to'lov va qarzdorlar serverdan olinadi", async ({ page }) => {
    const requests = [];
    await mockServer(page, { requests });
    await page.goto('/payment-stats/month/Dek?year=2026-2027');
    await expect(page.getByRole('cell', { name: 'Python-1' })).toBeVisible();
    await page.getByRole('button', { name: "Shu oydagi to'lovlar jurnali (101)" }).click();
    await expect(page.getByText('CHK-0', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: "Qarzdorlar ro'yxati (1)" }).click();
    await expect(page.getByRole('link', { name: 'Ism0 Sinov' })).toBeVisible();
    expect(requests).toContain('GET /dashboard/payment-stats?year=2026-2027&month=Dek');
    expect(requests).toContain('GET /payments?dateFrom=2026-12-01&dateTo=2026-12-31&page=1&limit=100');

    // SMS xizmati ulanmagan: "yuborildi" deyilmaydi
    await page.getByRole('button', { name: 'SMS', exact: true }).click();
    await expect(page.getByText('SMS yuborilmadi')).toBeVisible();

    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Excel export' }).click();
    const csv = readFileSync(await (await download).path(), 'utf8');
    expect(csv.split('\n')).toHaveLength(102);
    expect(csv).toContain('"CHK-100"');
  });

  test("Oy sahifasi: server javob bermasa xato chiqadi, namuna ma'lumot chiqmaydi", async ({ page }) => {
    await mockServer(page, { failStats: true });
    await page.goto('/payment-stats/month/Dek?year=2026-2027');
    await expect(page.getByText("Ma'lumot yuklanmadi")).toBeVisible();
    await expect(page.getByRole('button', { name: "Qarzdorlar ro'yxati (0)" })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sinflar va Guruhlar kesimi (0)' })).toBeVisible();
  });

  test("Kurslar: o'rtacha narx to'g'ri hisoblanadi", async ({ page }) => {
    await mockServer(page);
    await page.goto('/courses');
    await expect(page.getByText('IELTS').first()).toBeVisible();
    expect(await digits(card(page, "O'rtacha Narx"))).toBe('750000');
  });
});
