import { InvoiceStatus, PayrollStatus, PrismaClient, User } from "@prisma/client";
import { JobsService } from "../src/jobs/jobs.service";
import { NotificationsService } from "../src/notifications/notifications.service";
import { PrismaService } from "../src/prisma/prisma.service";
import { startTestApp } from "./support";

type TestApp = Awaited<ReturnType<typeof startTestApp>>;
type Reply = Awaited<ReturnType<TestApp["call"]>>;

describe("Money and data integrity", () => {
  let app: TestApp;
  let prisma: PrismaClient;
  let t: Awaited<ReturnType<TestApp["makeTenant"]>>;
  let foreign: Awaited<ReturnType<TestApp["makeTenant"]>>;
  let admin: User;
  let cashboxId: string;

  const get = (url: string, as = admin) => app.call("GET", url, { as });
  const post = (url: string, body: unknown = {}, as = admin) => app.call("POST", url, { as, body });
  const put = (url: string, body: unknown) => app.call("PUT", url, { as: admin, body });
  const del = (url: string) => app.call("DELETE", url, { as: admin });
  const ok = (replies: Reply[]) => replies.filter((r) => r.status < 300).length;
  const times = <T>(n: number, run: (i: number) => Promise<T>) =>
    Promise.all(Array.from({ length: n }, (_, i) => run(i)));

  const cash = async (id = cashboxId) =>
    Number((await prisma.cashbox.findUniqueOrThrow({ where: { id } })).balance);
  const debt = async (id: string) =>
    Number((await prisma.student.findUniqueOrThrow({ where: { id } })).balance);
  const invoiceOf = async (id: string) => {
    const { paidAmount, status } = await prisma.invoice.findUniqueOrThrow({ where: { id } });
    return [Number(paidAmount), status];
  };

  const newStudent = (extra = {}) =>
    prisma.student.create({
      data: {
        organizationId: t.org.id,
        branchId: t.branch.id,
        firstName: "Pul",
        lastName: "Sinov",
        phone: app.phone(),
        ...extra,
      },
    });
  const pay = async (body: Record<string, unknown>) => {
    const res = await post("/payments", { amount: 100, cashboxId, ...body });
    expect(res.text.slice(0, 200) + res.status).toContain("201");
    return res.body;
  };
  const newInvoice = async (studentId: string, unitPrice = 100) => {
    const items = [{ description: "Dars", quantity: 1, unitPrice }];
    const res = await post("/finance/invoices", { studentId, items });
    expect(res.status).toBe(201);
    return res.body;
  };

  beforeAll(async () => {
    app = await startTestApp("money", "71");
    prisma = app.prisma;
    t = await app.makeTenant("kassa", ["ALL"]);
    foreign = await app.makeTenant("begona", ["ALL"]);
    admin = t.admin;
    const cashbox = await prisma.cashbox.create({
      data: { organizationId: t.org.id, branchId: t.branch.id, name: "Kassa", isDefault: true },
    });
    cashboxId = cashbox.id;
  }, 120000);

  // Whatever the test did, each cashbox must equal the sum of its ledger.
  afterEach(async () => {
    const boxes = await prisma.cashbox.findMany({ where: { organizationId: t.org.id } });
    for (const box of boxes) {
      const { _sum } = await prisma.transaction.aggregate({
        where: { cashboxId: box.id },
        _sum: { amount: true },
      });
      expect([box.name, Number(box.balance)]).toEqual([box.name, Number(_sum.amount || 0)]);
    }
  });

  afterAll(() => app.stop());

  describe("refund and void", () => {
    it("never gives back more than was paid", async () => {
      const student = await newStudent();
      const before = await cash();
      const payment = await pay({ studentId: student.id });
      expect((await post(`/payments/${payment.id}/refund`, { amount: 60 })).status).toBe(201);
      expect((await post(`/payments/${payment.id}/refund`, { amount: 60 })).status).toBe(400);
      const rest = await post(`/payments/${payment.id}/refund`, {});
      expect([rest.status, rest.body.status]).toEqual([201, "REFUNDED"]);
      expect([await cash(), await debt(student.id)]).toEqual([before, 0]);
    });

    it("voids only what is left after a partial refund", async () => {
      const student = await newStudent();
      const before = await cash();
      const payment = await pay({ studentId: student.id });
      await post(`/payments/${payment.id}/refund`, { amount: 30 });
      expect((await post(`/payments/${payment.id}/void`)).status).toBe(201);
      expect([await cash(), await debt(student.id)]).toEqual([before, 0]);
    });

    it("happens once when clicked many times at the same moment", async () => {
      const student = await newStudent();
      const before = await cash();
      const voided = await pay({ studentId: student.id });
      expect(ok(await times(5, () => post(`/payments/${voided.id}/void`)))).toBe(1);
      const refunded = await pay({ studentId: student.id });
      const replies = await times(5, () => post(`/payments/${refunded.id}/refund`, { amount: 40 }));
      expect(ok(replies)).toBe(2);
      expect([await cash(), await debt(student.id)]).toEqual([before + 20, 20]);
    });

    it("takes the money off the invoice it had paid", async () => {
      const student = await newStudent();
      const invoice = await newInvoice(student.id);
      const payment = await pay({ studentId: student.id, invoiceId: invoice.id });
      expect(await invoiceOf(invoice.id)).toEqual([100, InvoiceStatus.PAID]);
      await post(`/payments/${payment.id}/refund`, { amount: 30 });
      expect(await invoiceOf(invoice.id)).toEqual([70, InvoiceStatus.PARTIALLY_PAID]);
      await post(`/payments/${payment.id}/void`);
      expect(await invoiceOf(invoice.id)).toEqual([0, InvoiceStatus.ISSUED]);
    });

    it("follows the same rules through /finance/refund", async () => {
      const student = await newStudent();
      const payment = await pay({ studentId: student.id });
      const refund = (amount: number) =>
        post("/finance/refund", { paymentId: payment.id, amount, reason: "Sinov" });
      expect((await refund(-50)).status).toBe(400);
      expect((await refund(40)).status).toBe(201);
      expect((await get(`/payments/${payment.id}`)).body.status).toBe("PAID");
      expect((await refund(61)).status).toBe(400);
      expect(await debt(student.id)).toBe(60);
    });
  });

  describe("paying an invoice", () => {
    it("rejects another payer's, a settled or a cancelled invoice", async () => {
      const [mine, other] = [await newStudent(), await newStudent()];
      const invoice = await newInvoice(other.id);
      const wrong = { amount: 100, cashboxId, studentId: mine.id, invoiceId: invoice.id };
      expect((await post("/payments", wrong)).status).toBe(400);
      await pay({ studentId: other.id, invoiceId: invoice.id });
      const again = { ...wrong, studentId: other.id };
      expect((await post("/payments", again)).status).toBe(400);
      const cancelled = await newInvoice(mine.id);
      await put(`/finance/invoices/${cancelled.id}`, { status: "CANCELLED" });
      expect((await post("/payments", { ...wrong, invoiceId: cancelled.id })).status).toBe(400);
      expect(await debt(mine.id)).toBe(0);
    });

    it("never pays more than the total, even at the same moment", async () => {
      const student = await newStudent();
      const invoice = await newInvoice(student.id);
      await times(4, () =>
        post("/payments", { amount: 60, cashboxId, studentId: student.id, invoiceId: invoice.id })
      );
      expect(await invoiceOf(invoice.id)).toEqual([100, InvoiceStatus.PAID]);
      const { _sum } = await prisma.paymentAllocation.aggregate({
        where: { invoiceId: invoice.id },
        _sum: { amount: true },
      });
      expect(Number(_sum.amount)).toBe(100);
    });

    it("allocates a payment only within its unused part and the invoice's debt", async () => {
      const [student, other] = [await newStudent(), await newStudent()];
      const [invoice, theirs] = [await newInvoice(student.id, 70), await newInvoice(other.id)];
      const payment = await pay({ studentId: student.id });
      const allocate = (invoiceId: string, amount: number) =>
        post("/finance/allocate", { paymentId: payment.id, invoiceId, amount });
      expect((await allocate(invoice.id, -10)).status).toBe(400);
      expect((await allocate(invoice.id, 80)).status).toBe(400);
      expect((await allocate(theirs.id, 10)).status).toBe(400);
      expect(ok(await times(3, () => allocate(invoice.id, 40)))).toBe(1);
      expect(await invoiceOf(invoice.id)).toEqual([40, InvoiceStatus.PARTIALLY_PAID]);
      await post(`/payments/${payment.id}/void`);
      expect((await allocate(invoice.id, 10)).status).toBe(400);
      expect(await invoiceOf(invoice.id)).toEqual([0, InvoiceStatus.ISSUED]);
    });
  });

  describe("invoices", () => {
    it("get different numbers when created at the same moment", async () => {
      const student = await newStudent();
      const invoices = await times(8, () => newInvoice(student.id));
      expect(new Set(invoices.map((i) => i.invoiceNumber)).size).toBe(8);
    });

    it("reject negative totals", async () => {
      const student = await newStudent();
      const create = (item: object, extra = {}) =>
        post("/finance/invoices", {
          studentId: student.id,
          items: [{ description: "Dars", quantity: 1, unitPrice: 100, ...item }],
          ...extra,
        });
      expect((await create({ quantity: -1 })).status).toBe(400);
      expect((await create({ unitPrice: -5 })).status).toBe(400);
      expect((await create({}, { discountAmount: 101 })).status).toBe(400);
      expect((await create({}, { discountAmount: 100 })).status).toBe(201);
    });

    it("become paid only through a payment and keep it when someone deletes them", async () => {
      const student = await newStudent();
      const invoice = await newInvoice(student.id);
      const url = `/finance/invoices/${invoice.id}`;
      expect((await put(url, { status: "PAID" })).status).toBe(400);
      await pay({ studentId: student.id, invoiceId: invoice.id });
      expect((await put(url, { status: "CANCELLED" })).status).toBe(400);
      expect((await del(url)).status).toBe(400);
      expect(await invoiceOf(invoice.id)).toEqual([100, InvoiceStatus.PAID]);
    });
  });

  describe("payments list and totals", () => {
    it("keeps the date and category that were sent and filters by them", async () => {
      const student = await newStudent();
      const sent = { paymentDate: "2024-03-10T09:00:00.000Z", category: "BOOKS" };
      const book = await pay({ studentId: student.id, ...sent });
      const tuition = await pay({ studentId: student.id });
      expect([book.paymentDate, book.category]).toEqual([sent.paymentDate, "BOOKS"]);
      const ids = async (query: string) => {
        const res = await get(`/payments?studentId=${student.id}&${query}`);
        return res.body.items.map((p: { id: string }) => p.id);
      };
      expect(await ids("dateFrom=2024-03-10&dateTo=2024-03-10")).toEqual([book.id]);
      expect(await ids("dateFrom=2024-03-11")).toEqual([tuition.id]);
      expect(await ids("category=BOOKS")).toEqual([book.id]);
      expect(await ids("cashboxId=yoq")).toEqual([]);
    });

    it("says no instead of ignoring a changed amount", async () => {
      const payment = await pay({});
      expect((await put(`/payments/${payment.id}`, { amount: 5 })).status).toBe(400);
      const saved = await put(`/payments/${payment.id}`, { method: "CARD", category: "EXAM" });
      expect([saved.body.method, saved.body.category]).toEqual(["CARD", "EXAM"]);
    });

    it("counts income without refunds, every debtor and only the branch's cashboxes", async () => {
      const own = await app.makeTenant("hisob", ["ALL"]);
      const boxes = { organizationId: own.org.id };
      const branch = await prisma.branch.create({ data: { ...boxes, name: "Ikkinchi" } });
      await prisma.cashbox.createMany({
        data: [
          { ...boxes, branchId: own.branch.id, name: "Asosiy", isDefault: true },
          { ...boxes, branchId: branch.id, name: "Ikkinchi" },
        ],
      });
      await prisma.student.createMany({
        data: Array.from({ length: 12 }, () => ({
          ...boxes,
          branchId: own.branch.id,
          firstName: "Qarz",
          lastName: "Dor",
          phone: app.phone(),
          balance: -10,
        })),
      });
      const created = await post("/payments", { amount: 100, branchId: own.branch.id }, own.admin);
      await post(`/payments/${created.body.id}/refund`, { amount: 30 }, own.admin);
      const cashier = await app.makeUser(own.org.id, "CASHIER", own.branch.id);
      const { body } = await get("/payments/summary", cashier);
      expect([Number(body.totalIncome), Number(body.monthlyIncome)]).toEqual([70, 70]);
      expect([body.debtorsCount, body.debtors.length]).toEqual([12, 10]);
      expect(body.cashboxes.map((c: { name: string }) => c.name)).toEqual(["Asosiy"]);
      expect((await get("/finance/summary", own.admin)).body.totalRevenue).toBe(70);
    });

    it("opens one default cashbox for a new branch, not one per request", async () => {
      const branch = await prisma.branch.create({
        data: { organizationId: t.org.id, name: "Yangi" },
      });
      await times(4, () => post("/payments", { amount: 10, branchId: branch.id }));
      const boxes = await prisma.cashbox.findMany({ where: { branchId: branch.id } });
      expect(boxes.map((b) => Number(b.balance))).toEqual([40]);
    });
  });

  describe("expenses", () => {
    it("move the cashbox when edited and give the money back when deleted", async () => {
      const before = await cash();
      const { body } = await post("/finance/expenses", { title: "Ijara", amount: 100, cashboxId });
      const url = `/finance/expenses/${body.id}`;
      expect((await put(url, { amount: 150 })).status).toBe(200);
      expect(await cash()).toBe(before - 150);
      expect(ok(await times(3, () => del(url)))).toBe(1);
      expect(await cash()).toBe(before);
    });

    it("reject a negative amount and another tenant's category", async () => {
      const category = await prisma.expenseCategory.create({
        data: { organizationId: foreign.org.id, name: "Begona" },
      });
      const expense = { title: "Ijara", amount: -100, cashboxId };
      expect((await post("/finance/expenses", expense)).status).toBe(400);
      const { body } = await post("/finance/expenses", { ...expense, amount: 1 });
      const url = `/finance/expenses/${body.id}`;
      expect((await put(url, { amount: -1 })).status).toBe(400);
      expect((await put(url, { categoryId: category.id })).status).toBe(400);
    });
  });

  describe("payroll", () => {
    const newEmployee = async () => {
      const person = { firstName: "Ish", lastName: "Chi", position: "Ustoz", baseSalary: 1000 };
      return (await post("/employees", { ...person, phone: app.phone(), branchId: t.branch.id }))
        .body;
    };
    const salary = (employeeId: string, baseAmount = 1000, extra = {}) =>
      post("/employees/payroll", { employeeId, period: "2026-12", baseAmount, ...extra });

    it("pays a month once, in parts if needed, out of the cashbox", async () => {
      const before = await cash();
      const employee = await newEmployee();
      expect(ok(await times(3, () => salary(employee.id, 600)))).toBe(1);
      expect((await salary(employee.id, 400, { bonusAmount: 50 })).status).toBe(201);
      expect((await salary(employee.id, 1)).status).toBe(409);
      expect(await cash()).toBe(before - 1050);
    });

    it("becomes cancelled when its expense is deleted", async () => {
      const before = await cash();
      const employee = await newEmployee();
      const { body } = await salary(employee.id);
      expect((await put(`/finance/expenses/${body.expenseId}`, { amount: 5 })).status).toBe(400);
      expect((await del(`/finance/expenses/${body.expenseId}`)).status).toBe(200);
      const saved = await prisma.payroll.findUniqueOrThrow({ where: { id: body.id } });
      expect([saved.status, await cash()]).toEqual([PayrollStatus.CANCELLED, before]);
      expect((await salary(employee.id)).status).toBe(201);
    });

    it("survives removing the employee", async () => {
      const [paid, unused] = [await newEmployee(), await newEmployee()];
      await salary(paid.id);
      expect((await del(`/employees/${paid.id}`)).body.status).toBe("TERMINATED");
      expect(await prisma.payroll.count({ where: { employeeId: paid.id } })).toBe(1);
      await del(`/employees/${unused.id}`);
      expect(await prisma.employee.count({ where: { id: unused.id } })).toBe(0);
    });
  });

  describe("enrolling", () => {
    const fullGroup = async () => {
      const room = await prisma.room.create({
        data: { organizationId: t.org.id, branchId: t.branch.id, name: app.phone(), capacity: 1 },
      });
      const created = await prisma.group.create({
        data: { ...t.group, id: undefined, customFields: undefined, roomId: room.id },
      });
      const sitting = await newStudent();
      await prisma.groupEnrollment.create({
        data: { groupId: created.id, studentId: sitting.id },
      });
      return created.id;
    };
    const newLead = (extra = {}) =>
      prisma.lead.create({
        data: {
          organizationId: t.org.id,
          branchId: t.branch.id,
          fullName: "Lid Sinov",
          phone: app.phone(),
          ...extra,
        },
      });
    const made = async (phone: string) => [
      await prisma.customer.count({ where: { phone } }),
      await prisma.student.count({ where: { phone } }),
    ];

    it("converts a lead once and all or nothing", async () => {
      const lead = await newLead();
      const convert = (body = {}) => post(`/leads/${lead.id}/convert`, body);
      expect((await convert({ groupId: await fullGroup() })).status).toBe(400);
      expect((await convert({ groupId: foreign.group.id })).status).toBe(400);
      expect(await made(lead.phone)).toEqual([0, 0]);
      expect(ok(await times(3, () => convert({ groupId: t.group.id })))).toBe(1);
      expect((await convert({ createStudent: false })).status).toBe(409);
      expect(await made(lead.phone)).toEqual([1, 1]);
    });

    it("does not leave a customer behind when the student already exists", async () => {
      const student = await newStudent();
      const lead = await newLead({ phone: student.phone });
      expect((await post(`/leads/${lead.id}/convert`)).status).toBe(409);
      expect(await made(student.phone)).toEqual([0, 1]);
    });

    it("respects the room and writes history when done from the student form", async () => {
      const groupId = await fullGroup();
      const phone = app.phone();
      const person = { firstName: "Yangi", lastName: "Talaba", phone, branchId: t.branch.id };
      const full = await post("/students", { ...person, initialGroupId: groupId });
      expect([full.status, ...(await made(phone))]).toEqual([400, 0, 0]);
      const student = await newStudent();
      const url = `/students/${student.id}`;
      expect((await put(url, { initialGroupId: groupId })).status).toBe(400);
      expect((await put(url, { initialGroupId: t.group.id })).status).toBe(200);
      expect(await prisma.enrollmentHistory.count({ where: { studentId: student.id } })).toBe(1);
    });

    it("does not rename a parent that another child already has", async () => {
      const phone = app.phone();
      const child = (parentName: string) =>
        post("/students", {
          firstName: "Farzand",
          lastName: "Sinov",
          phone: app.phone(),
          branchId: t.branch.id,
          parents: [{ fullName: parentName, phone }],
        });
      await child("Karimov Anvar");
      expect((await child("A.")).status).toBe(201);
      const parent = await prisma.parent.findFirstOrThrow({
        where: { phone },
        include: { students: true },
      });
      expect([parent.fullName, parent.students.length]).toEqual(["Karimov Anvar", 2]);
    });

    it("moves an archived student to the branch that brings them back", async () => {
      const branch = await prisma.branch.create({
        data: { organizationId: t.org.id, name: "Boshqa" },
      });
      const old = await newStudent({ deletedAt: new Date() });
      const person = { firstName: "Qayta", lastName: "Keldi", phone: old.phone };
      const { body } = await post("/students", { ...person, branchId: branch.id });
      expect([body.id, body.branchId]).toEqual([old.id, branch.id]);
    });
  });

  describe("import", () => {
    const confirm = (entityType: string, rows: object[]) =>
      post("/data-transfer/import/confirm", { entityType, rows });

    it("credits payments to the student and the cashbox, all or none", async () => {
      const student = await newStudent();
      const total = async () => {
        const { _sum } = await prisma.cashbox.aggregate({
          where: { organizationId: t.org.id },
          _sum: { balance: true },
        });
        return Number(_sum.balance);
      };
      const before = await total();
      const row = { studentId: student.id, amount: 100, method: "CASH" };
      expect((await confirm("PAYMENT", [row, { ...row, studentId: "yoq" }])).status).toBe(400);
      expect((await confirm("PAYMENT", [row, { ...row, amount: -5 }])).status).toBe(400);
      expect((await confirm("PAYMENT", [row, { ...row, method: "PUL" }])).status).toBe(400);
      expect([await total(), await debt(student.id)]).toEqual([before, 0]);
      expect((await confirm("PAYMENT", [row, row, row])).body.importedCount).toBe(3);
      expect([await total(), await debt(student.id)]).toEqual([before + 300, 300]);
    });

    it("keeps every column of the lead template", async () => {
      const phone = app.phone();
      const csvContent =
        "Ism,Familiya,Telefon,Sinf_yoki_Kurs,Manba,Kutilayotgan_summa,Izoh\n" +
        `Bekzod,Rahimov,${phone},1-sinf,Instagram,3200000,Sinov darsiga yozildi`;
      const preview = await post("/data-transfer/import/preview", {
        entityType: "LEAD",
        csvContent,
      });
      expect((await confirm("LEAD", preview.body.validRows)).body.importedCount).toBe(1);
      const lead = await prisma.lead.findFirstOrThrow({ where: { phone } });
      expect([lead.fullName, lead.source, Number(lead.amount)]).toEqual([
        "Bekzod Rahimov",
        "Instagram",
        3200000,
      ]);
      expect(lead.notes).toBe("Sinov darsiga yozildi. Yo'nalish: 1-sinf");
    });

    it("shows a repeated phone before importing and saves nothing if one is taken", async () => {
      const [phone, archived] = [app.phone(), await newStudent({ deletedAt: new Date() })];
      const row = { firstName: "Import", lastName: "Sinov", phone };
      const rows = [row, row, { ...row, phone: archived.phone }];
      const preview = await post("/data-transfer/import/preview", { entityType: "STUDENT", rows });
      expect([preview.body.validCount, preview.body.invalidCount]).toEqual([1, 2]);
      expect((await confirm("STUDENT", rows)).status).toBe(400);
      expect(await prisma.student.count({ where: { phone } })).toBe(0);
    });
  });

  it("runs a background job once even if two runners pick it up", async () => {
    const send = jest.fn().mockResolvedValue({});
    const jobs = new JobsService(
      prisma as unknown as PrismaService,
      { send } as unknown as NotificationsService
    );
    const job = await prisma.job.create({
      data: { organizationId: t.org.id, type: "NOTIFICATION", payload: { title: "Sinov" } },
    });
    await times(3, () => jobs.processJob(job.id));
    expect(send).toHaveBeenCalledTimes(1);
    const saved = await prisma.job.findUniqueOrThrow({ where: { id: job.id } });
    expect([saved.status, saved.attempts]).toEqual(["COMPLETED", 1]);
  });
});
