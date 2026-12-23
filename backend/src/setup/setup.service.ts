import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { AuditService } from "../audit/audit.service";
import { AuthService } from "../auth/auth.service";
import {
  AuditAction,
  BusinessType,
  Organization,
  Prisma,
  Role,
  SystemConfig,
  User,
} from "@prisma/client";
import { InitializeSetupDto, UpdateConfigDto } from "./dto/setup.dto";
import { AuthenticatedUser } from "../types";
import * as bcrypt from "bcryptjs";

const DEFAULT_MODULES = [
  "LEADS",
  "STUDENTS",
  "GROUPS",
  "COURSES",
  "ATTENDANCE",
  "FINANCE",
  "SMS",
  "PAYMENTS",
];

const asJson = (value: unknown) => value as Prisma.InputJsonValue;

@Injectable()
export class SetupService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authService: AuthService,
    private readonly auditService: AuditService
  ) {}

  // Integration keys are never part of this answer: every signed-in role reads it.
  private describe(org: Organization & { config: SystemConfig | null }) {
    return {
      isSetupCompleted: org.isSetupCompleted,
      businessType: org.businessType,
      organization: {
        id: org.id,
        name: org.name,
        slug: org.slug,
        businessType: org.businessType,
        logo: org.logo,
        phone: org.phone,
        address: org.address,
        primaryColor: org.primaryColor,
        currency: org.currency,
        plan: org.plan,
      },
      enabledModules: org.config?.enabledModules || [],
      features: org.config?.features || {},
      terminology: org.config?.terminology || {},
    };
  }

  async getStatus(orgId?: string | null) {
    const org =
      orgId &&
      (await this.prisma.organization.findUnique({
        where: { id: orgId },
        include: { config: true },
      }));
    if (org) return this.describe(org);

    const completed = await this.prisma.organization.count({ where: { isSetupCompleted: true } });
    return {
      isSetupCompleted: completed > 0,
      businessType: BusinessType.COURSE_CENTER,
      organization: null,
      enabledModules: [],
      features: {},
      terminology: {},
    };
  }

  async getOrganizations(user: AuthenticatedUser) {
    const orgs = await this.prisma.organization.findMany({
      where: user.role === Role.SUPER_ADMIN ? {} : { id: user.organizationId ?? "" },
      include: { config: true },
      orderBy: { createdAt: "asc" },
    });

    return orgs.map((o) => ({
      id: o.id,
      name: o.name,
      slug: o.slug,
      businessType: o.businessType,
      phone: o.phone,
      address: o.address,
      primaryColor: o.primaryColor || "#4F46E5",
      currency: o.currency || "UZS",
      enabledModules: o.config?.enabledModules || [],
      features: o.config?.features || {},
      terminology: o.config?.terminology || {},
    }));
  }

  async switchOrganization(id: string, user: AuthenticatedUser) {
    if (user.role !== Role.SUPER_ADMIN) {
      throw new ForbiddenException("Tashkilotni faqat bosh administrator almashtira oladi");
    }
    const org = await this.prisma.organization.findUnique({
      where: { id },
      include: { config: true },
    });
    if (!org) {
      throw new BadRequestException("Tashkilot topilmadi");
    }
    const account = await this.prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    const tokens = await this.authService.generateTokens({ ...account, organizationId: org.id });
    return { ...this.describe(org), ...tokens };
  }

  async initialize(data: InitializeSetupDto, caller?: AuthenticatedUser) {
    const isFirstSetup = (await this.prisma.user.count()) === 0;
    if (!isFirstSetup && caller?.role !== Role.SUPER_ADMIN) {
      throw new ForbiddenException("Yangi tashkilotni faqat bosh administrator qo'sha oladi");
    }

    const slug =
      data.slug ||
      data.organizationName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") ||
      "org-" + Date.now();
    if (await this.prisma.organization.findUnique({ where: { slug } })) {
      throw new ConflictException("Bunday nomli tashkilot allaqachon mavjud");
    }

    const me =
      caller && (await this.prisma.user.findUniqueOrThrow({ where: { id: caller.id } }));
    const newAdmin = data.adminPhone === me?.phone ? null : await this.newAdminData(data, !me);

    const { org, admin } = await this.prisma.$transaction(async (tx) => {
      const created = await tx.organization.create({
        data: {
          name: data.organizationName,
          slug,
          businessType: data.businessType,
          phone: data.phone,
          address: data.address,
          primaryColor: data.primaryColor || "#4F46E5",
          currency: data.currency || "UZS",
          isSetupCompleted: true,
          config: { create: this.newConfigData(data) },
        },
      });
      return {
        org: created,
        admin:
          newAdmin &&
          (await tx.user.create({ data: { ...newAdmin, organizationId: created.id } })),
      };
    });

    // The first administrator signs in; a super admin moves on to the tenant they just added.
    const account = (me || admin) as User;
    await this.auditService.log({
      organizationId: org.id,
      userId: account.id,
      action: AuditAction.CREATE,
      entityType: "Organization",
      entityId: org.id,
      after: { name: org.name, admin: admin?.phone || account.phone },
    });
    const tokens = await this.authService.generateTokens({ ...account, organizationId: org.id });

    return {
      success: true,
      message: "EduCRM muvaffaqiyatli sozlandi va ishga tushirildi!",
      ...tokens,
      organization: {
        id: org.id,
        name: org.name,
        businessType: org.businessType,
        slug: org.slug,
      },
      user: {
        id: account.id,
        firstName: account.firstName,
        lastName: account.lastName,
        phone: account.phone,
        role: account.role,
      },
    };
  }

  private async newAdminData(data: InitializeSetupDto, isFirst: boolean) {
    const { adminPhone: phone, adminEmail, adminPassword } = data;
    if (!phone || !adminPassword) {
      throw new BadRequestException("Administrator telefoni va paroli ko'rsatilishi shart!");
    }
    const email = adminEmail || undefined;
    const taken = await this.prisma.user.findFirst({
      where: { OR: [{ phone }, ...(email ? [{ email }] : [])] },
    });
    if (taken) {
      throw new ConflictException("Bu telefon yoki email bilan foydalanuvchi allaqachon mavjud");
    }
    return {
      firstName: data.adminFirstName || "Admin",
      lastName: data.adminLastName || "",
      phone,
      email,
      password: await bcrypt.hash(adminPassword, 10),
      role: isFirst ? Role.SUPER_ADMIN : Role.ADMIN,
    };
  }

  private newConfigData(data: InitializeSetupDto) {
    const isSchool = data.businessType === BusinessType.SCHOOL;
    return {
      businessType: data.businessType,
      enabledModules: data.enabledModules || DEFAULT_MODULES,
      features: asJson(
        data.features || {
          gradingSystem: isSchool,
          canteenService: isSchool,
          transportService: isSchool,
          contracts: true,
          trialLessons: true,
        }
      ),
      terminology: asJson(
        data.terminology || {
          studentLabel: "O'quvchi",
          teacherLabel: isSchool ? "O'qituvchi" : "Mentor / O'qituvchi",
          groupLabel: isSchool ? "Sinf" : "Guruh",
          courseLabel: isSchool ? "Fan / Dars" : "Kurs",
        }
      ),
      integrations: asJson(data.integrations || {}),
    };
  }

  async updateConfig(data: UpdateConfigDto, orgId: string, userId?: string) {
    const org = await this.prisma.organization.findUnique({
      where: { id: orgId },
      include: { config: true },
    });
    if (!org) {
      throw new BadRequestException("Tashkilot topilmadi. Avval setup o'tkazing!");
    }

    if (data.organizationName || data.primaryColor) {
      await this.prisma.organization.update({
        where: { id: org.id },
        data: {
          name: data.organizationName || org.name,
          primaryColor: data.primaryColor || org.primaryColor,
        },
      });
    }

    const changes = {
      enabledModules: data.enabledModules,
      features: data.features && asJson(data.features),
      terminology: data.terminology && asJson(data.terminology),
      integrations: data.integrations && asJson(data.integrations),
    };
    const config = await this.prisma.systemConfig.upsert({
      where: { organizationId: org.id },
      create: {
        ...changes,
        organizationId: org.id,
        businessType: org.businessType,
        enabledModules: data.enabledModules || DEFAULT_MODULES,
      },
      update: changes,
    });

    await this.auditService.log({
      organizationId: org.id,
      userId,
      action: AuditAction.UPDATE,
      entityType: "SystemConfig",
      entityId: config.id,
      before: org.config || undefined,
      after: config,
    });

    return {
      success: true,
      message: "Sozlamalar saqlandi",
      config,
    };
  }

  async getModules(orgId?: string) {
    const allModules = [
      {
        id: "STUDENTS",
        name: "O'quvchilar va Mijozlar",
        description: "O'quvchilar bazasi, shartnomalar, balans va ota-onalar",
        category: "CORE",
      },
      {
        id: "GROUPS",
        name: "Sinflar va Guruhlar",
        description: "O'quv guruhlari, xonalar, dars jadvali",
        category: "CORE",
      },
      {
        id: "COURSES",
        name: "Kurslar va Fanlar",
        description: "O'quv dasturlari va narxlar",
        category: "CORE",
      },
      {
        id: "ATTENDANCE",
        name: "Davomat va Baholash",
        description: "Dars davomati va imtihon jurnali",
        category: "ACADEMIC",
      },
      {
        id: "FINANCE",
        name: "Moliya va Xarajatlar",
        description: "Kassalar, xarajatlar, hisob-fakturalar",
        category: "FINANCE",
      },
      {
        id: "PAYMENTS",
        name: "To'lovlar va Kvitansiyalar",
        description: "To'lov qabuli, qaytarishlar, kassa operatsiyalari",
        category: "FINANCE",
      },
      {
        id: "LEADS",
        name: "Lidlar va CRM Voronka",
        description: "Yangi arizalar, kanban voronka, konversiya",
        category: "CRM",
      },
      {
        id: "SMS",
        name: "SMS va Bildirishnomalar",
        description: "Telegram, SMS, email xabarnomalar",
        category: "COMMUNICATION",
      },
      {
        id: "SCHEDULING",
        name: "Xonalar va Resurslar Taqsimoti",
        description: "Xonalar, proyektorlar, avto taqvim",
        category: "OPERATIONS",
      },
      {
        id: "WORKFLOW",
        name: "Workflow va Avtomatlashtirish",
        description: "Triggler va avtomatik qoidalar",
        category: "AUTOMATION",
      },
    ];

    let enabledList = [
      "LEADS",
      "STUDENTS",
      "GROUPS",
      "COURSES",
      "ATTENDANCE",
      "FINANCE",
      "SMS",
      "PAYMENTS",
    ];

    if (orgId) {
      const config = await this.prisma.systemConfig.findUnique({
        where: { organizationId: orgId },
        select: { enabledModules: true },
      });
      if (config?.enabledModules) {
        enabledList = config.enabledModules.map((m) => m.toUpperCase());
      }
    }

    return allModules.map((m) => ({
      ...m,
      isEnabled: enabledList.includes(m.id) || enabledList.includes("ALL"),
    }));
  }
}
