import { INestApplication, ValidationPipe } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { Test } from "@nestjs/testing";
import { PrismaClient, Role, User } from "@prisma/client";
import * as bcrypt from "bcryptjs";
import { AppModule } from "../src/app.module";
import { AllExceptionsFilter } from "../src/common/filters/all-exceptions.filter";
import { JobsService } from "../src/jobs/jobs.service";

/**
 * Starts the whole app on a free port, so requests pass the real guards, pipes and filters.
 * Every tenant made here is removed by stop(). Give each suite its own two-digit phone code.
 */
export async function startTestApp(suite: string, phoneCode: string) {
  const prisma = new PrismaClient();
  const run = Date.now().toString();
  let seq = 0;

  const phone = () => `+998${phoneCode}${run.slice(-5)}${String(++seq).padStart(2, "0")}`;

  async function makeUser(organizationId: string, role: Role, branchId?: string) {
    const user = await prisma.user.create({
      data: {
        organizationId,
        firstName: "Test",
        lastName: role,
        phone: phone(),
        role,
        password: await bcrypt.hash("old-password", 4),
        hashedRefreshToken: "refresh-hash",
      },
    });
    if (branchId) await prisma.userBranch.create({ data: { userId: user.id, branchId } });
    return user;
  }

  async function makeTenant(name: string, enabledModules: string[]) {
    const org = await prisma.organization.create({
      data: { name: `${name} ${run}`, slug: `${suite}-${name}-${run}`, isSetupCompleted: true },
    });
    await prisma.systemConfig.create({
      data: {
        organizationId: org.id,
        enabledModules,
        integrations: { eskizToken: `secret-${name}` },
      },
    });
    const branch = await prisma.branch.create({ data: { organizationId: org.id, name: "Asosiy" } });
    const admin = await makeUser(org.id, Role.ADMIN, branch.id);
    const teacher = await makeUser(org.id, Role.TEACHER, branch.id);
    const course = await prisma.course.create({
      data: { organizationId: org.id, name: "Kurs", price: 100, duration: 1, lessonCount: 12 },
    });
    const group = await prisma.group.create({
      data: {
        organizationId: org.id,
        branchId: branch.id,
        courseId: course.id,
        teacherId: teacher.id,
        name: `${name} guruhi`,
        startTime: "09:00",
        endTime: "10:00",
        startDate: new Date(),
      },
    });
    const student = await prisma.student.create({
      data: {
        organizationId: org.id,
        branchId: branch.id,
        firstName: name,
        lastName: "O'quvchi",
        phone: phone(),
        enrollments: { create: { groupId: group.id } },
      },
    });
    return { org, branch, admin, teacher, course, group, student };
  }

  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    // The dev server owns the queue; a test run must not pick up its jobs.
    .overrideProvider(JobsService)
    .useValue({})
    .compile();
  const app: INestApplication = moduleRef.createNestApplication({ logger: false });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    })
  );
  app.useGlobalFilters(new AllExceptionsFilter());
  app.setGlobalPrefix("api");
  await app.listen(0, "127.0.0.1");
  const base = `http://127.0.0.1:${app.getHttpServer().address().port}`;
  const jwt = moduleRef.get(JwtService, { strict: false });

  const tokenFor = (user: User, organizationId = user.organizationId) =>
    jwt.sign({ sub: user.id, phone: user.phone, role: user.role, organizationId });

  async function call(
    method: string,
    url: string,
    options: { as?: User; token?: string; body?: unknown; headers?: Record<string, string> } = {}
  ) {
    const token = options.token || (options.as && tokenFor(options.as));
    const res = await fetch(`${base}/api${url}`, {
      method,
      headers: {
        "content-type": "application/json",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
    const text = await res.text();
    return { status: res.status, text, body: text ? JSON.parse(text) : null };
  }

  async function stop() {
    const orgs = await prisma.organization.findMany({
      where: { OR: [{ slug: { endsWith: run } }, { slug: { startsWith: `taken-${run}` } }] },
      select: { id: true },
    });
    const organizationId = { in: orgs.map((o) => o.id) };
    await prisma.payment.deleteMany({ where: { organizationId } });
    await prisma.auditLog.deleteMany({ where: { organizationId } });
    await prisma.group.deleteMany({ where: { organizationId } });
    await prisma.organization.deleteMany({ where: { id: organizationId } });
    await prisma.$disconnect();
    await app.close();
  }

  return { prisma, run, jwt, phone, makeUser, makeTenant, tokenFor, call, stop };
}
