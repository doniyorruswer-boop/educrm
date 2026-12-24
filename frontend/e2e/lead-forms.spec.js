const { test, expect } = require('@playwright/test');

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': '*',
};
const COURSE = { id: 'c1', name: 'Python', price: '850000.00' };
const LEAD = {
  id: 'l1', fullName: 'Ali Karimov', phone: '+998900000001', status: 'NEW', source: 'Instagram',
  courseId: 'c1', course: COURSE, amount: '700000.00', createdAt: '2026-12-01T09:00:00Z',
};

/** Yozish so'rovlarini yig'adigan soxta server. */
async function openLeads(page, { lead = {}, businessType = 'COURSE_CENTER', writeDelay = 0, cached } = {}) {
  const writes = [];
  const org = { id: 'org1', name: 'Sinov', businessType };
  await page.addInitScript(({ organization, copy }) => {
    localStorage.setItem('token', 'e2e-token');
    localStorage.setItem('user', JSON.stringify({ id: 'u1', role: 'ADMIN' }));
    localStorage.setItem('organization', JSON.stringify(organization));
    if (copy) localStorage.setItem(`educrm_leads_store_${organization.businessType}`, JSON.stringify([copy]));
  }, { organization: org, copy: cached && { ...LEAD, ...cached } });
  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace('/api', '');
    const reply = (body, status = 200) =>
      route.fulfill({ status, headers: CORS, contentType: 'application/json', body: JSON.stringify(body) });
    if (request.method() === 'OPTIONS') return reply({});
    if (request.method() !== 'GET') {
      const body = request.postDataJSON();
      writes.push({ path, method: request.method(), ...body });
      await new Promise((resolve) => setTimeout(resolve, writeDelay));
      return reply({ id: 'x1', ...body }, 201);
    }
    if (path === '/leads') return reply([{ ...LEAD, ...lead }]);
    if (path === '/courses') return reply([COURSE, { id: 'c2', name: 'Dizayn', price: '1' }]);
    if (path === '/setup/status') return reply({ isSetupCompleted: true, businessType, organization: org });
    return reply(path === '/setup/config' ? {} : []);
  });
  await page.goto('/leads');
  await expect(page.getByText('Ali Karimov')).toBeVisible();
  return writes;
}

const edit = async (page) => {
  await page.getByRole('button', { name: 'Tahrirlash' }).first().click();
  return page.getByRole('dialog');
};
const fillNewLead = async (page) => {
  await page.getByRole('button', { name: 'Yangi Lid', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByPlaceholder('Bekzod').fill('Olim');
  await dialog.getByPlaceholder('Rahimov', { exact: true }).fill('Sodiqov');
  await dialog.getByPlaceholder('+998901234567').fill('+998900000003');
  return dialog;
};
const required = (scope, label) => scope.getByText(`«${label}» to'ldirilishi shart`);

test.describe('Lidlar: majburiy maydonlar', () => {
  test("Tahrirlash: ism va telefon bo'sh bo'lsa saqlanmaydi, to'ldirilsa xato o'chadi va saqlanadi", async ({ page }) => {
    const writes = await openLeads(page);
    const dialog = await edit(page);
    await dialog.getByPlaceholder('Bekzod').fill('   ');
    await dialog.getByPlaceholder('+998901234567').fill('');
    await dialog.getByRole('button', { name: "O'zgarishlarni Saqlash" }).click();
    await expect(required(dialog, 'Ism')).toBeVisible();
    await expect(required(dialog, 'Telefon raqami')).toBeVisible();
    expect(writes).toHaveLength(0);

    await dialog.getByPlaceholder('Bekzod').fill('Vali');
    await expect(required(dialog, 'Ism')).toHaveCount(0);
    await dialog.getByPlaceholder('+998901234567').fill('+99890');
    await expect(dialog.getByText("noto'g'ri kiritilgan")).toBeVisible();
    await dialog.getByPlaceholder('+998901234567').fill('+998900000002');
    await dialog.getByRole('button', { name: "O'zgarishlarni Saqlash" }).click();
    await expect(dialog).toHaveCount(0);
    expect(writes).toEqual([
      expect.objectContaining({ path: '/leads/l1', fullName: 'Vali Karimov', phone: '+998900000002', courseId: 'c1' }),
    ]);
  });

  test("Tahrirlash: kursi yo'q lidga kurs o'zi yozib qo'yilmaydi, tanlash so'raladi", async ({ page }) => {
    const writes = await openLeads(page, { lead: { courseId: null, course: null } });
    const dialog = await edit(page);
    await dialog.getByRole('button', { name: "O'zgarishlarni Saqlash" }).click();
    await expect(required(dialog, 'Qiziqqan kursi')).toBeVisible();
    expect(writes).toHaveLength(0);
  });

  test("Tahrirlash, maktab: sinf uchun kurs so'ralmaydi va begona kurs yozilmaydi", async ({ page }) => {
    const writes = await openLeads(page, {
      businessType: 'SCHOOL', lead: { courseId: null, course: null, notes: '[type:SCHOOL] 4-sinf' },
    });
    const dialog = await edit(page);
    await dialog.getByRole('button', { name: "O'zgarishlarni Saqlash" }).click();
    await expect(dialog).toHaveCount(0);
    expect(writes).toHaveLength(1);
    expect(writes[0].courseId).toBeUndefined();
  });

  test("Yangi lid: bo'sh forma saqlanmaydi, oyna qayta ochilganda xato turmaydi", async ({ page }) => {
    const writes = await openLeads(page);
    await page.getByRole('button', { name: 'Yangi Lid', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Saqlash', exact: true }).click();
    for (const label of ['Ism', 'Familiya', 'Telefon raqami', 'Qiziqqan kursi']) {
      await expect(required(dialog, label)).toBeVisible();
    }
    expect(writes).toHaveLength(0);
    await expect(page.getByText('muvaffaqiyatli saqlandi')).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Bekor qilish' }).click();
    await page.getByRole('button', { name: 'Yangi Lid', exact: true }).click();
    await expect(required(dialog, 'Ism')).toHaveCount(0);
  });

  test("Yangi lid, maktab: kiritilmagan summa o'rniga son o'ylab topilmaydi", async ({ page }) => {
    const writes = await openLeads(page, { businessType: 'SCHOOL' });
    const dialog = await fillNewLead(page);
    await dialog.getByRole('button', { name: 'Saqlash', exact: true }).click();
    await expect(dialog).toHaveCount(0);
    expect(writes).toHaveLength(1);
    expect(writes[0].amount).toBeUndefined();
  });

  test("Bosqich va mavsum: nomi bo'sh bo'lsa sababi aytiladi", async ({ page }) => {
    await openLeads(page);
    await page.getByRole('button', { name: 'Sozlash' }).click();
    await page.getByRole('button', { name: '+ Guruh yaratish' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Saqlash', exact: true }).click();
    await expect(required(dialog, 'Bosqich nomi')).toBeVisible();
    await dialog.getByRole('button', { name: 'Bekor qilish' }).click();
    await page.getByRole('button', { name: /Qabul 2026-2027/ }).click();
    await page.getByRole('button', { name: '+ Yangi mavsum' }).click();
    await dialog.getByRole('button', { name: 'Mavsum Yaratish' }).click();
    await expect(required(dialog, 'Mavsum nomi')).toBeVisible();
  });

  test("Qabul qilish oynasi: yulduzchali maydon bo'sh bo'lsa keyingi qadamga o'tmaydi", async ({ page }) => {
    const writes = await openLeads(page, { businessType: 'SCHOOL' });
    await page.locator('[draggable="true"]', { hasText: 'Ali Karimov' }).getByRole('button').last().click();
    const wizard = page.locator('.modal-window');
    const next = wizard.getByRole('button', { name: 'Keyingisi' });
    await next.click();
    await expect(required(wizard, "Tug'ilgan sana")).toBeVisible();
    await wizard.getByText('Sanani tanlang').first().click();
    await page.getByRole('button', { name: 'Bugun', exact: true }).click();
    await expect(required(wizard, "Tug'ilgan sana")).toHaveCount(0);

    // Tepadagi 4-qadamni bosib, ota-ona qadamini sakrab o'tib bo'lmaydi
    await wizard.getByRole('button', { name: /^4/ }).click();
    await expect(required(wizard, 'Ota-onasi F.I.Sh')).toBeVisible();
    await expect(wizard.getByRole('button', { name: 'Saqlash va Qabul Qilish' })).toHaveCount(0);
    await wizard.getByPlaceholder("To'liq F.I.Sh kiriting").fill('Karim Karimov');
    await next.click();
    await next.click();
    await wizard.getByPlaceholder('Masalan: 3 200 000').fill('');
    await wizard.getByRole('button', { name: 'Saqlash va Qabul Qilish' }).click();
    await expect(wizard.getByText("To'lov summasini kiriting")).toBeVisible();
    expect(writes).toHaveLength(0);
  });
});

test.describe('Lidlar: sinf tugmasi va ikki marta bosish', () => {
  const NOTE = 'Hozir 3-sinf, matematikaga qiziqadi';
  const classButton = (dialog, name) => dialog.getByRole('button', { name, exact: true });
  const PICKED = /bg-primary/;

  test("Tahrirlash, maktab: sinf tanlansa izoh o'chmaydi, qayta tanlansa faqat sinf almashadi", async ({ page }) => {
    const writes = await openLeads(page, { businessType: 'SCHOOL', lead: { courseId: null, course: null, notes: NOTE } });
    const dialog = await edit(page);
    const note = dialog.getByPlaceholder('Mijoz haqida eslatma...');
    await classButton(dialog, '4').click();
    await expect(note).toHaveValue(`4-sinf. ${NOTE}`);
    await classButton(dialog, '11').click();
    await expect(note).toHaveValue(`11-sinf. ${NOTE}`);
    await expect(classButton(dialog, '11')).toHaveClass(PICKED);
    await expect(classButton(dialog, '1')).not.toHaveClass(PICKED);

    await dialog.getByRole('button', { name: "O'zgarishlarni Saqlash" }).click();
    await expect(dialog).toHaveCount(0);
    expect(writes[0].notes).toBe(`[type:SCHOOL] 11-sinf. ${NOTE}`);
    await expect(page.getByText('11-sinf', { exact: true })).toBeVisible();
  });

  test("Yangi lid: Saqlash ikki marta bosilsa bitta lid yaratiladi", async ({ page }) => {
    const writes = await openLeads(page, { businessType: 'SCHOOL', writeDelay: 400 });
    const dialog = await fillNewLead(page);
    await dialog.getByRole('button', { name: 'Saqlash', exact: true }).dblclick();
    await expect(dialog).toHaveCount(0);
    expect(writes).toHaveLength(1);
    await expect(page.getByText('Olim Sodiqov')).toHaveCount(1);
  });

  test("Yangi lid: oyna yopilayotganda kelgan ikkinchi bosish yolg'on xato chiqarmaydi", async ({ page }) => {
    const writes = await openLeads(page, { businessType: 'SCHOOL' });
    const dialog = await fillNewLead(page);
    const save = await dialog.getByRole('button', { name: 'Saqlash', exact: true }).elementHandle();
    await save.click();
    await expect(dialog).toHaveCount(0);
    await save.evaluate((button) => button.click());
    await expect(page.getByText('muvaffaqiyatli saqlandi')).toBeVisible();
    await expect(page.getByText("to'ldirilishi shart")).toHaveCount(0);
    expect(writes).toHaveLength(1);
  });

  test("Tahrirlash va o'chirish: ikki marta bosilsa bitta so'rov ketadi", async ({ page }) => {
    const writes = await openLeads(page, { writeDelay: 400 });
    const dialog = await edit(page);
    await dialog.getByRole('button', { name: "O'zgarishlarni Saqlash" }).dblclick();
    await expect(dialog).toHaveCount(0);
    expect(writes).toHaveLength(1);

    await edit(page);
    await dialog.getByRole('button', { name: "Lidni o'chirish" }).click();
    await dialog.getByRole('button', { name: "Tasdiqlash va O'chirish" }).dblclick();
    await expect(page.getByText('Ali Karimov', { exact: true })).toHaveCount(0);
    expect(writes.filter((write) => write.method === 'DELETE')).toHaveLength(1);
  });

  test("Tahrirlash: server rad etsa oyna ochiq qoladi, tugma qotib qolmaydi", async ({ page }) => {
    await openLeads(page);
    await page.route('**/api/leads/l1', (route) =>
      route.request().method() === 'OPTIONS'
        ? route.fulfill({ status: 200, headers: CORS })
        : route.fulfill({ status: 500, headers: CORS, contentType: 'application/json', body: '{}' })
    );
    const dialog = await edit(page);
    const save = dialog.getByRole('button', { name: "O'zgarishlarni Saqlash" });
    await save.click();
    await expect(page.getByText("O'zgarishlar saqlanmadi")).toBeVisible();
    await expect(save).toBeEnabled();
  });
});

test.describe("Lidlar: brauzerdagi eski nusxa serverdagini to'smaydi", () => {
  const NO_COURSE = { courseId: null, course: null };
  const card = (page) => page.locator('[draggable="true"]', { hasText: 'Ali Karimov' }).last();

  test("Maktab: sinf boshqa kompyuterda o'zgargan bo'lsa, kartada yangisi turadi", async ({ page }) => {
    await openLeads(page, {
      businessType: 'SCHOOL',
      lead: { ...NO_COURSE, notes: '[type:SCHOOL] 9-sinf. Izoh' },
      cached: { ...NO_COURSE, courseName: '4-sinf' },
    });
    await expect(card(page)).toContainText('9-sinf');
    await expect(card(page)).not.toContainText('4-sinf');
  });

  test("Bog'cha: tahrirlash eski guruhni serverdagi yangi guruh ustiga yozmaydi", async ({ page }) => {
    const writes = await openLeads(page, {
      businessType: 'KINDERGARTEN',
      lead: { ...NO_COURSE, notes: '[type:KINDERGARTEN] Bilimdonlar guruhi. Izoh' },
      cached: { ...NO_COURSE, courseName: 'Mittivoylar guruhi' },
    });
    const dialog = await edit(page);
    await dialog.getByRole('button', { name: "O'zgarishlarni Saqlash" }).click();
    await expect(dialog).toHaveCount(0);
    expect(writes[0].notes).toBe('[type:KINDERGARTEN] Bilimdonlar guruhi. Izoh');
  });

  for (const [businessType, invented] of [['SCHOOL', '1-sinf'], ['KINDERGARTEN', 'Kichik guruh']]) {
    test(`${businessType}: tanlanmagan sinf yoki guruh o'rniga "${invented}" yozib qo'yilmaydi`, async ({ page }) => {
      await openLeads(page, { businessType, lead: { ...NO_COURSE, notes: 'Qabul haqida ariza' } });
      await expect(card(page).getByText('—', { exact: true })).toBeVisible();
      await expect(card(page)).not.toContainText(invented);
    });
  }

  test("Maktab: sinfsiz lid tahrirlangandan keyin ham sinfi o'ylab topilmaydi", async ({ page }) => {
    await openLeads(page, { businessType: 'SCHOOL', lead: { ...NO_COURSE, notes: 'Qabul haqida ariza' } });
    const dialog = await edit(page);
    await dialog.getByPlaceholder('Bekzod').fill('Vali');
    await dialog.getByRole('button', { name: "O'zgarishlarni Saqlash" }).click();
    const edited = page.locator('[draggable="true"]', { hasText: 'Vali Karimov' }).last();
    await expect(edited.getByText('—', { exact: true })).toBeVisible();
  });

  test("O'quv markazi: kursi serverda yo'q lidda brauzerdagi kurs nomi qoladi", async ({ page }) => {
    await openLeads(page, { lead: NO_COURSE, cached: { ...NO_COURSE, courseName: 'Robototexnika' } });
    await expect(card(page)).toContainText('Robototexnika');
  });
});
