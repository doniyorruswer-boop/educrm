import { startTestApp } from "./support";

type TestApp = Awaited<ReturnType<typeof startTestApp>>;

// PHASE_2: the dashboard shows what is in the database and never a made-up number.
describe("Dashboard numbers", () => {
  let app: TestApp;
  let empty: Awaited<ReturnType<TestApp["makeTenant"]>>;
  let t: Awaited<ReturnType<TestApp["makeTenant"]>>;

  const stats = async (tenant: typeof t, query = "") =>
    (await app.call("GET", `/dashboard/stats?${query}`, { as: tenant.admin })).body;
  const paymentStats = async (tenant: typeof t, query: string) =>
    (await app.call("GET", `/dashboard/payment-stats?${query}`, { as: tenant.admin })).body;

  beforeAll(async () => {
    app = await startTestApp("dash", "72");
    [empty, t] = [await app.makeTenant("bosh", ["ALL"]), await app.makeTenant("tola", ["ALL"])];
    const { prisma } = app;
    await prisma.groupEnrollment.deleteMany({ where: { groupId: empty.group.id } });
    await prisma.lead.create({
      data: {
        organizationId: empty.org.id,
        branchId: empty.branch.id,
        fullName: "Eski lid",
        phone: app.phone(),
        createdAt: new Date("2020-01-15"),
      },
    });
    await prisma.student.update({
      where: { id: t.student.id },
      data: { balance: -250, parentName: "Ota Ona", parentPhone: "+998711112233" },
    });
    const pay = (amount: number, paymentDate: string) =>
      app.call("POST", "/payments", {
        as: t.admin,
        body: { studentId: t.student.id, amount, paymentDate },
      });
    const march = await pay(100, "2024-03-10");
    await app.call("POST", `/payments/${march.body.id}/refund`, {
      as: t.admin,
      body: { amount: 30 },
    });
    await pay(40, "2024-04-02");
  }, 120000);

  afterAll(() => app.stop());

  it("are zero when there is nothing to count", async () => {
    const body = await stats(empty, "range=today");
    expect([body.monthlyPlan, body.planPercentage, body.attendanceRate]).toEqual([0, 0, 0]);
    expect((await paymentStats(empty, "year=2023-2024")).baselineMonthlyPlan).toBe(0);
  });

  it("belong to the chosen period, not to all time", async () => {
    const { salesFunnel, stageStudents } = await stats(empty, "range=today");
    expect([salesFunnel.inquiries, salesFunnel.payments]).toEqual([0, 0]);
    expect(stageStudents.inquiries).toEqual([]);
    const old = await stats(empty, "startDate=2020-01-01&endDate=2020-01-31");
    expect([old.salesFunnel.inquiries, old.stageStudents.inquiries.length]).toEqual([1, 1]);
  });

  it("do not count the refunded part as income", async () => {
    const body = await stats(t, "startDate=2024-03-01&endDate=2024-03-31&year=2023-2024");
    expect([body.totalRevenue, body.collectedThisMonth]).toEqual([110, 70]);
    expect(body.paymentMethods.series).toEqual([110]);
    const month = (key: string) =>
      body.monthlyPaymentChart.find((m: { month: string }) => m.month === key).collected;
    expect([month("Mar"), month("Apr")]).toEqual([70, 40]);
  });

  it("give one month's classes and the real debtors", async () => {
    const march = await paymentStats(t, "year=2023-2024&month=Mar");
    expect(march.classes).toMatchObject([{ name: "tola guruhi", plan: 100, fact: 70 }]);
    expect(march.debtors).toMatchObject([
      {
        studentId: t.student.id,
        className: "tola guruhi",
        debtAmount: 140,
        parentName: "Ota Ona",
        parentPhone: "+998711112233",
      },
    ]);
    const year = await paymentStats(t, "year=2023-2024");
    expect([year.totalFact, year.classes[0].fact, year.classes[0].plan]).toEqual([110, 110, 1000]);
  });

  it("name the group of the student who paid", async () => {
    const res = await app.call("GET", `/payments?studentId=${t.student.id}`, { as: t.admin });
    expect(res.body.items[0].student.enrollments).toEqual([{ group: { name: "tola guruhi" } }]);
  });
});
