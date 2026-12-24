import { JwtService } from "@nestjs/jwt";
import { PermissionScope, Role, User } from "@prisma/client";
import * as bcrypt from "bcryptjs";
import { startTestApp } from "./support";

type TestApp = Awaited<ReturnType<typeof startTestApp>>;

describe("Access control over HTTP", () => {
  let prisma: TestApp["prisma"];
  let run: string;
  let jwt: TestApp["jwt"];
  let phone: TestApp["phone"];
  let makeUser: TestApp["makeUser"];
  let tokenFor: TestApp["tokenFor"];
  let call: TestApp["call"];
  let stop: TestApp["stop"];
  let a: Awaited<ReturnType<TestApp["makeTenant"]>>;
  let b: Awaited<ReturnType<TestApp["makeTenant"]>>;
  let owner: User;

  beforeAll(async () => {
    const app = await startTestApp("access", "70");
    ({ prisma, run, jwt, phone, makeUser, tokenFor, call, stop } = app);
    a = await app.makeTenant("alfa", [
      "STUDENTS",
      "GROUPS",
      "COURSES",
      "LEADS",
      "ATTENDANCE",
      "ROOMS",
    ]);
    b = await app.makeTenant("beta", ["ALL"]);
    owner = await makeUser(a.org.id, Role.SUPER_ADMIN);
  }, 120000);

  afterAll(() => stop());

  describe("tenant comes from the token only", () => {
    it.each(["x-organization-id", "x-tenant-id"])("ignores the %s header", async (header) => {
      const res = await call("GET", "/students", {
        as: a.admin,
        headers: { [header]: b.org.id },
      });
      expect(res.status).toBe(200);
      expect(res.body.items.map((s: { id: string }) => s.id)).toEqual([a.student.id]);
    });

    it("does not unlock a module with another tenant's id", async () => {
      const res = await call("GET", "/finance/invoices", {
        as: a.admin,
        headers: { "x-organization-id": b.org.id },
      });
      expect(res.status).toBe(403);
    });

    it("keeps a regular user in their own tenant even if the token says otherwise", async () => {
      const res = await call("GET", "/students", { token: tokenFor(a.admin, b.org.id) });
      expect(res.body.items.map((s: { id: string }) => s.id)).toEqual([a.student.id]);
    });
  });

  describe("setup endpoints", () => {
    it.each([
      ["GET", "/setup/organizations"],
      ["GET", "/setup/config"],
      ["GET", "/setup/modules"],
      ["PUT", "/setup/config"],
    ])("%s %s needs a login", async (method, url) => {
      const res = await call(method, url, method === "PUT" ? { body: {} } : {});
      expect(res.status).toBe(401);
    });

    it("tells an anonymous visitor only whether setup is done", async () => {
      const res = await call("GET", "/setup/status");
      expect(res.status).toBe(200);
      expect(res.body.isSetupCompleted).toBe(true);
      expect(res.body.organization).toBeNull();
      expect(res.text).not.toContain("secret-");
    });

    it("returns the caller's own tenant and never its integration keys", async () => {
      const res = await call("GET", "/setup/status", { as: b.teacher });
      expect(res.body.organization.id).toBe(b.org.id);
      expect(res.text).not.toContain("secret-");
    });

    it("does not let an anonymous caller take over an account or a tenant", async () => {
      const res = await call("POST", "/setup/initialize", {
        body: {
          organizationName: "Egallangan",
          slug: `access-alfa-${run}`,
          businessType: "COURSE_CENTER",
          adminPhone: a.admin.phone,
          adminEmail: `taken-${run}@example.test`,
          adminPassword: "attacker-password",
        },
      });
      expect(res.status).toBe(403);
      const after = await prisma.user.findUniqueOrThrow({ where: { id: a.admin.id } });
      expect(after.role).toBe(Role.ADMIN);
      expect(after.password).toBe(a.admin.password);
      const org = await prisma.organization.findUniqueOrThrow({ where: { id: a.org.id } });
      expect(org.name).toBe(a.org.name);
    });

    it("lets the super admin add a tenant without touching their own account", async () => {
      const body = {
        organizationName: "Yangi filial",
        slug: `taken-${run}`,
        businessType: "SCHOOL",
        adminPhone: owner.phone,
        adminPassword: "whatever-password",
      };
      const created = await call("POST", "/setup/initialize", { as: owner, body });
      expect(created.status).toBe(201);
      const me = await prisma.user.findUniqueOrThrow({ where: { id: owner.id } });
      expect(me.password).toBe(owner.password);
      expect(me.organizationId).toBe(a.org.id);

      const again = await call("POST", "/setup/initialize", { as: owner, body });
      expect(again.status).toBe(409);
    });

    it("updates only the caller's own tenant config", async () => {
      const before = await prisma.systemConfig.findUniqueOrThrow({
        where: { organizationId: b.org.id },
      });
      const res = await call("PUT", "/setup/config", {
        as: b.admin,
        body: { terminology: { groupLabel: "Sinf" } },
      });
      expect(res.status).toBe(200);
      const after = await prisma.systemConfig.findUniqueOrThrow({
        where: { organizationId: b.org.id },
      });
      expect(after.terminology).toEqual({ groupLabel: "Sinf" });
      expect(after.enabledModules).toEqual(before.enabledModules);
      expect((await call("PUT", "/setup/config", { as: b.teacher, body: {} })).status).toBe(403);
    });

    it("switches tenant only for the super admin, by issuing a new token", async () => {
      expect((await call("POST", `/setup/switch/${b.org.id}`, { as: a.admin })).status).toBe(403);
      expect((await call("POST", `/setup/switch/${b.org.id}`)).status).toBe(401);

      const res = await call("POST", `/setup/switch/${b.org.id}`, { as: owner });
      expect(res.status).toBe(201);
      const students = await call("GET", "/students", { token: res.body.accessToken });
      expect(students.body.items.map((s: { id: string }) => s.id)).toEqual([b.student.id]);

      const refreshed = await call("POST", "/auth/refresh", {
        body: { refreshToken: res.body.refreshToken },
      });
      const still = await call("GET", "/students", { token: refreshed.body.accessToken });
      expect(still.body.items.map((s: { id: string }) => s.id)).toEqual([b.student.id]);
    });

    it("lists other tenants only to the super admin", async () => {
      const own = await call("GET", "/setup/organizations", { as: b.admin });
      expect(own.body.map((o: { id: string }) => o.id)).toEqual([b.org.id]);
      const all = await call("GET", "/setup/organizations", { as: owner });
      expect(all.body.map((o: { id: string }) => o.id)).toEqual(
        expect.arrayContaining([a.org.id, b.org.id])
      );
    });
  });

  describe("accounts", () => {
    it("does not let an anonymous caller lift a lockout", async () => {
      const lockedUntil = new Date(Date.now() + 600000);
      await prisma.user.update({ where: { id: b.teacher.id }, data: { lockedUntil } });
      const locked = async () =>
        (await prisma.user.findUniqueOrThrow({ where: { id: b.teacher.id } })).lockedUntil !== null;

      const body = { identifier: b.teacher.phone };
      expect((await call("POST", "/auth/unlock", { body })).status).toBe(401);
      expect((await call("POST", "/auth/unlock", { as: a.admin, body })).status).toBe(404);
      expect((await call("POST", "/auth/unlock", { as: b.admin, body: {} })).status).toBe(400);
      expect(await locked()).toBe(true);

      expect((await call("POST", "/auth/unlock", { as: b.admin, body })).status).toBe(200);
      expect(await locked()).toBe(false);
    });

    it("does not accept a refresh token as an access token", async () => {
      const token = jwt.sign({ sub: a.admin.id, type: "refresh" });
      expect((await call("GET", "/students", { token })).status).toBe(401);
    });

    it("does not end a session on a forged token", async () => {
      const forged = new JwtService({ secret: "not-the-secret" }).sign({ sub: a.teacher.id });
      await call("POST", "/auth/logout", { token: forged, body: {} });
      const after = await prisma.user.findUniqueOrThrow({ where: { id: a.teacher.id } });
      expect(after.hashedRefreshToken).toBe("refresh-hash");
    });

    it("rejects the token of a deactivated or demoted admin at once", async () => {
      const admin = await makeUser(a.org.id, Role.ADMIN);
      expect((await call("GET", "/users", { as: admin })).status).toBe(200);
      await prisma.user.update({ where: { id: admin.id }, data: { role: Role.TEACHER } });
      expect((await call("GET", "/users", { as: admin })).status).toBe(403);
      await prisma.user.update({
        where: { id: admin.id },
        data: { role: Role.ADMIN, isActive: false },
      });
      expect((await call("GET", "/users", { as: admin })).status).toBe(403);
      expect((await call("GET", "/auth/profile", { as: admin })).status).toBe(403);
    });

    it("lets only an admin hand out the ADMIN role", async () => {
      const permission = await prisma.permission.findUniqueOrThrow({
        where: { code: "settings.manage" },
      });
      const role = await prisma.customRole.create({
        data: {
          organizationId: a.org.id,
          name: `Sozlovchi ${run}`,
          permissions: {
            create: { permissionId: permission.id, scope: PermissionScope.ORGANIZATION },
          },
        },
      });
      const manager = await makeUser(a.org.id, Role.MANAGER, a.branch.id);
      await prisma.user.update({ where: { id: manager.id }, data: { customRoleId: role.id } });

      const body = { firstName: "Yangi", lastName: "Admin", role: "ADMIN", password: "12345678" };
      const created = await call("POST", "/users", {
        as: manager,
        body: { ...body, phone: phone() },
      });
      expect(created.status).toBe(403);
      const promoted = await call("PUT", `/users/${a.teacher.id}`, {
        as: manager,
        body: { role: "ADMIN" },
      });
      expect(promoted.status).toBe(403);
      const takeover = await call("PUT", `/users/${a.admin.id}`, {
        as: manager,
        body: { password: "new-password" },
      });
      expect(takeover.status).toBe(403);
      expect(
        (await call("POST", "/users", { as: a.admin, body: { ...body, phone: phone() } })).status
      ).toBe(201);
    });

    it("keeps salaries and payroll away from staff without settings.manage", async () => {
      expect((await call("GET", "/employees", { as: a.teacher })).status).toBe(403);
      expect((await call("GET", "/employees/payroll/summary", { as: a.teacher })).status).toBe(403);
      expect((await call("GET", "/employees", { as: a.admin })).status).toBe(200);
    });
  });

  it("never returns password or refresh-token hashes", async () => {
    const { group, course, student, org, teacher } = b;
    const lesson = await prisma.lesson.create({
      data: { groupId: group.id, title: "1-dars", date: new Date() },
    });
    const exam = await prisma.exam.create({ data: { groupId: group.id, title: "Imtihon" } });
    const customer = await prisma.customer.create({
      data: { organizationId: org.id, firstName: "Mijoz", lastName: "B", phone: phone() },
    });
    await prisma.lead.create({
      data: {
        organizationId: org.id,
        fullName: "Lid",
        phone: phone(),
        customerId: customer.id,
        managerId: teacher.id,
      },
    });
    const urls = [
      "/students",
      `/students/${student.id}`,
      `/students/${student.id}/progress`,
      "/groups",
      `/groups/${group.id}`,
      `/courses/${course.id}`,
      `/lessons/${lesson.id}`,
      `/exams/${exam.id}`,
      `/crm/customers/${customer.id}`,
    ];
    for (const url of urls) {
      const res = await call("GET", url, { as: b.admin });
      expect([url, res.status]).toEqual([url, 200]);
      expect([url, /password|hashedRefreshToken|salaryAmount/i.test(res.text)]).toEqual([
        url,
        false,
      ]);
    }
  });

  describe("records of another tenant", () => {
    it("cannot be linked to branches", async () => {
      const link = (branchId: string, userId: string) =>
        call("POST", `/branches/${branchId}/users/${userId}`, { as: a.admin, body: {} });
      expect((await link(a.branch.id, b.teacher.id)).status).toBe(404);
      expect((await link(b.branch.id, a.teacher.id)).status).toBe(404);
      const removed = await call("DELETE", `/branches/${b.branch.id}/users/${b.teacher.id}`, {
        as: a.admin,
      });
      expect(removed.status).toBe(404);
      const list = await call("GET", `/branches/user/${b.teacher.id}`, { as: a.admin });
      expect(list.body).toEqual([]);
    });

    it("cannot be used as a lead's stage, pipeline or manager", async () => {
      const foreign = await prisma.pipeline.create({
        data: {
          organizationId: b.org.id,
          name: "Begona",
          stages: { create: { name: "Begona bosqich", order: 1 } },
        },
        include: { stages: true },
      });
      const lead = await prisma.lead.create({
        data: { organizationId: a.org.id, fullName: "Lid A", phone: phone() },
      });
      const stageId = foreign.stages[0].id;
      expect(
        (await call("POST", `/leads/${lead.id}/stage`, { as: a.admin, body: { stageId } })).status
      ).toBe(404);
      for (const body of [{ pipelineId: foreign.id }, { stageId }, { managerId: b.teacher.id }]) {
        const updated = await call("PUT", `/leads/${lead.id}`, { as: a.admin, body });
        expect([body, updated.status]).toEqual([body, 400]);
        const created = await call("POST", "/leads", {
          as: a.admin,
          body: { fullName: "Lid", phone: phone(), ...body },
        });
        expect([body, created.status]).toEqual([body, 400]);
      }
      const board = await call("GET", `/leads/kanban?pipelineId=${foreign.id}`, { as: a.admin });
      expect(board.text).not.toContain("Begona");
    });

    it("cannot be attached to a schedule, and a forced update still saves", async () => {
      const schedule = await prisma.schedule.create({
        data: {
          organizationId: a.org.id,
          branchId: a.branch.id,
          title: "Dars",
          startAt: new Date("2030-01-01T09:00:00Z"),
          endAt: new Date("2030-01-01T10:00:00Z"),
        },
      });
      const put = (body: unknown) =>
        call("PUT", `/schedules/${schedule.id}`, { as: a.admin, body });
      expect((await put({ instructorId: b.teacher.id })).status).toBe(400);
      expect((await put({ groupId: b.group.id })).status).toBe(400);
      expect((await put({ title: "Yangi", force: true })).status).toBe(200);
    });

    it("cannot be graded through a foreign lesson", async () => {
      const lesson = await prisma.lesson.create({
        data: { groupId: b.group.id, title: "Begona dars", date: new Date() },
      });
      const res = await call("POST", "/exams/grades", {
        as: a.admin,
        body: { lessonId: lesson.id, grades: [{ studentId: a.student.id, score: 5 }] },
      });
      expect(res.status).toBe(404);
    });
  });

  describe("branch scope", () => {
    it("moves a record to another branch, but never to another tenant's", async () => {
      const second = await prisma.branch.create({
        data: { organizationId: b.org.id, name: "Ko'chirish uchun" },
      });
      const student = await prisma.student.create({
        data: {
          organizationId: b.org.id,
          branchId: b.branch.id,
          firstName: "Ko'chuvchi",
          lastName: "O'quvchi",
          phone: phone(),
        },
      });
      const move = (branchId: string) =>
        call("PUT", `/students/${student.id}`, { as: b.admin, body: { branchId } });
      expect((await move(a.branch.id)).status).toBe(400);
      expect((await move(second.id)).status).toBe(200);
      const moved = await prisma.student.findUniqueOrThrow({ where: { id: student.id } });
      expect(moved.branchId).toBe(second.id);
    });

    it("hides customers, tasks and transactions of other branches", async () => {
      const other = await prisma.branch.create({
        data: { organizationId: b.org.id, name: "Ikkinchi" },
      });
      const manager = await makeUser(b.org.id, Role.BRANCH_MANAGER, other.id);
      const customer = await prisma.customer.create({
        data: {
          organizationId: b.org.id,
          branchId: b.branch.id,
          firstName: "Asosiy",
          lastName: "Mijoz",
          phone: phone(),
        },
      });
      const task = await prisma.task.create({
        data: { organizationId: b.org.id, branchId: b.branch.id, title: "Asosiy vazifa" },
      });
      const note = await prisma.crmNote.create({
        data: { organizationId: b.org.id, customerId: customer.id, content: "Asosiy izoh" },
      });
      const cashbox = await prisma.cashbox.create({
        data: { organizationId: b.org.id, branchId: b.branch.id, name: "Kassa" },
      });
      await prisma.transaction.create({
        data: {
          organizationId: b.org.id,
          branchId: b.branch.id,
          cashboxId: cashbox.id,
          type: "INCOME",
          amount: 5,
          description: "Asosiy kirim",
        },
      });

      for (const url of ["/crm/customers", "/crm/tasks", "/crm/notes", "/finance/transactions"]) {
        const mine = await call("GET", url, { as: manager });
        expect([url, mine.status, mine.text.includes("Asosiy")]).toEqual([url, 200, false]);
        const all = await call("GET", url, { as: b.admin });
        expect([url, all.text.includes("Asosiy")]).toEqual([url, true]);
      }
      expect((await call("GET", `/crm/customers/${customer.id}`, { as: manager })).status).toBe(
        404
      );
      expect((await call("DELETE", `/crm/tasks/${task.id}`, { as: manager })).status).toBe(404);
      expect((await call("DELETE", `/crm/notes/${note.id}`, { as: manager })).status).toBe(404);
    });
  });

  describe("partial updates", () => {
    it("keep the task type that was chosen, and take only a known one", async () => {
      const send = (method: string, url: string, body?: object) =>
        call(method, `/crm/tasks${url}`, { as: b.admin, body });
      const typeOf = async (title: string) =>
        (await prisma.task.findFirstOrThrow({ where: { organizationId: b.org.id, title } })).type;

      expect((await send("POST", "", { title: "Turisiz" })).status).toBe(201);
      expect(await typeOf("Turisiz")).toBe("TASK");
      expect((await send("POST", "", { title: "Notanish", type: "PARTY" })).status).toBe(400);

      expect((await send("POST", "", { title: "Mock", type: "EXAM" })).status).toBe(201);
      const { id } = await prisma.task.findFirstOrThrow({
        where: { organizationId: b.org.id, title: "Mock" },
      });
      await send("POST", `/${id}/complete`);
      expect(await typeOf("Mock")).toBe("EXAM");
      await send("PUT", `/${id}`, { type: "PAYMENT" });
      expect(await typeOf("Mock")).toBe("PAYMENT");
    });

    it("change only the fields that were sent", async () => {
      await prisma.student.update({ where: { id: b.student.id }, data: { status: "FROZEN" } });
      await call("PUT", `/students/${b.student.id}`, { as: b.admin, body: { notes: "izoh" } });
      const student = await prisma.student.findUniqueOrThrow({ where: { id: b.student.id } });
      expect(student.status).toBe("FROZEN");

      const payment = await prisma.payment.create({
        data: { organizationId: b.org.id, amount: 10, method: "PAYME" },
      });
      await call("PUT", `/payments/${payment.id}`, { as: b.admin, body: { notes: "izoh" } });
      const saved = await prisma.payment.findUniqueOrThrow({ where: { id: payment.id } });
      expect(saved.method).toBe("PAYME");

      await prisma.group.update({ where: { id: b.group.id }, data: { days: "EVEN_DAYS" } });
      await call("PUT", `/groups/${b.group.id}`, { as: b.admin, body: { name: "Yangi nom" } });
      const group = await prisma.group.findUniqueOrThrow({ where: { id: b.group.id } });
      expect(group.days).toBe("EVEN_DAYS");
    });
  });
});
