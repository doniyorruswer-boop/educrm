import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Optional,
} from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { AuditService } from "../audit/audit.service";
import { SubscriptionsService } from "../subscriptions/subscriptions.service";
import { Role, AuditAction } from "@prisma/client";
import { UpdateUserDto } from "./dto/user.dto";
import * as bcrypt from "bcryptjs";

@Injectable()
export class UsersService {
  constructor(
    private prisma: PrismaService,
    private auditService: AuditService,
    @Optional() private subscriptionsService?: SubscriptionsService
  ) {}

  async findAll(query: { role?: Role; search?: string; branchId?: string; orgId: string }) {
    const branchWhere = query.branchId
      ? { userBranches: { some: { branchId: query.branchId } } }
      : {};

    return this.prisma.user.findMany({
      where: {
        organizationId: query.orgId,
        deletedAt: null,
        isActive: true,
        role: query.role,
        ...branchWhere,
        OR: query.search
          ? [
              { firstName: { contains: query.search, mode: "insensitive" } },
              { lastName: { contains: query.search, mode: "insensitive" } },
              { phone: { contains: query.search } },
            ]
          : undefined,
      },
      select: {
        id: true,
        organizationId: true,
        firstName: true,
        lastName: true,
        phone: true,
        email: true,
        role: true,
        salaryType: true,
        salaryAmount: true,
        isActive: true,
        createdAt: true,
      },
      orderBy: { firstName: "asc" },
    });
  }

  async findOne(id: string, orgId: string) {
    const user = await this.prisma.user.findFirst({
      where: { id, organizationId: orgId, deletedAt: null },
      select: {
        id: true,
        organizationId: true,
        firstName: true,
        lastName: true,
        phone: true,
        email: true,
        role: true,
        salaryType: true,
        salaryAmount: true,
        isActive: true,
        createdAt: true,
      },
    });
    if (!user) throw new NotFoundException("Foydalanuvchi topilmadi");
    return user;
  }

  async create(
    data: {
      firstName: string;
      lastName: string;
      phone: string;
      email?: string;
      password?: string;
      role?: Role;
      customRoleId?: string;
      salaryType?: string;
      salaryAmount?: number;
    },
    orgId: string,
    userId?: string
  ) {
    if (this.subscriptionsService) {
      await this.subscriptionsService.checkLimit("MAX_USERS", 1, orgId);
    }

    await this.assertMayManage(userId, data.role);

    // Privilege Escalation Protection: Cannot create SUPER_ADMIN
    if (data.role === Role.SUPER_ADMIN) {
      throw new ForbiddenException("SUPER_ADMIN rolini yaratish yoki biriktirish taqiqlanadi");
    }

    if (data.customRoleId) {
      const customRole = await this.prisma.customRole.findFirst({
        where: { id: data.customRoleId, organizationId: orgId, deletedAt: null },
      });
      if (!customRole) {
        throw new BadRequestException(
          "Tanlangan custom rol topilmadi yoki ushbu tashkilotga tegishli emas"
        );
      }
    }

    if (!data.password) {
      throw new BadRequestException("Foydalanuvchi paroli ko'rsatilishi shart!");
    }
    const passwordHash = await bcrypt.hash(data.password, 10);

    const user = await this.prisma.user.create({
      data: {
        organizationId: orgId,
        firstName: data.firstName,
        lastName: data.lastName,
        phone: data.phone,
        email: data.email,
        password: passwordHash,
        role: data.role || Role.TEACHER,
        customRoleId: data.customRoleId || null,
        salaryType: data.salaryType,
        salaryAmount: data.salaryAmount,
      },
      select: {
        id: true,
        organizationId: true,
        firstName: true,
        lastName: true,
        phone: true,
        email: true,
        role: true,
        salaryType: true,
        salaryAmount: true,
        isActive: true,
        createdAt: true,
      },
    });

    await this.auditService.log({
      organizationId: orgId,
      userId,
      action: AuditAction.CREATE,
      entityType: "User",
      entityId: user.id,
      after: user,
    });

    return user;
  }

  async update(id: string, data: UpdateUserDto, orgId: string, currentUserId?: string) {
    const existing = await this.prisma.user.findFirst({ where: { id, organizationId: orgId } });
    if (!existing) throw new NotFoundException("Foydalanuvchi topilmadi");

    await this.assertMayManage(currentUserId, data.role, existing.role);

    // Privilege Escalation Protection
    if (data.role === Role.SUPER_ADMIN) {
      throw new ForbiddenException("SUPER_ADMIN rolini berish taqiqlanadi");
    }

    if (existing.role === Role.SUPER_ADMIN && currentUserId !== existing.id) {
      throw new ForbiddenException("SUPER_ADMIN foydalanuvchisini o'zgartirish taqiqlanadi");
    }

    // Prevent self-role escalation
    if (currentUserId && id === currentUserId && data.role && data.role !== existing.role) {
      throw new ForbiddenException("O'z rolingizni o'zingiz o'zgartirishingiz taqiqlanadi");
    }

    if (data.customRoleId) {
      const customRole = await this.prisma.customRole.findFirst({
        where: { id: data.customRoleId, organizationId: orgId, deletedAt: null },
      });
      if (!customRole) {
        throw new BadRequestException(
          "Tanlangan custom rol topilmadi yoki ushbu tashkilotga tegishli emas"
        );
      }
    }

    const password = data.password ? await bcrypt.hash(data.password, 10) : undefined;
    const updated = await this.prisma.user.update({
      where: { id },
      // A new password also ends the sessions opened with the old one.
      data: { ...data, password, hashedRefreshToken: password ? null : undefined },
      select: {
        id: true,
        organizationId: true,
        firstName: true,
        lastName: true,
        phone: true,
        email: true,
        role: true,
        salaryType: true,
        salaryAmount: true,
        isActive: true,
        createdAt: true,
      },
    });

    await this.auditService.log({
      organizationId: orgId,
      userId: currentUserId,
      action: AuditAction.UPDATE,
      entityType: "User",
      entityId: id,
      before: {
        id: existing.id,
        firstName: existing.firstName,
        lastName: existing.lastName,
        role: existing.role,
      },
      after: updated,
    });

    return updated;
  }

  async remove(id: string, orgId: string, currentUserId?: string) {
    const existing = await this.prisma.user.findFirst({
      where: { id, organizationId: orgId, deletedAt: null },
    });
    if (!existing) throw new NotFoundException("Foydalanuvchi topilmadi");

    if (currentUserId && id === currentUserId) {
      throw new BadRequestException("O'z hisobingizni o'chira olmaysiz");
    }

    if (existing.role === Role.SUPER_ADMIN) {
      throw new ForbiddenException("SUPER_ADMIN foydalanuvchisini o'chirish taqiqlanadi");
    }
    await this.assertMayManage(currentUserId, undefined, existing.role);

    const deleted = await this.prisma.user.update({
      where: { id },
      data: { isActive: false, deletedAt: new Date() },
      select: {
        id: true,
        organizationId: true,
        firstName: true,
        lastName: true,
        isActive: true,
      },
    });

    await this.auditService.log({
      organizationId: orgId,
      userId: currentUserId,
      action: AuditAction.DELETE,
      entityType: "User",
      entityId: id,
      before: existing,
      after: deleted,
    });

    return deleted;
  }

  // PHASE_3: settings.manage alone must not be a way to become, replace or remove an administrator.
  private async assertMayManage(callerId?: string, newRole?: Role, currentRole?: Role) {
    const isAdminRole = (role?: Role) => role === Role.ADMIN || role === Role.SUPER_ADMIN;
    if (!callerId || (!isAdminRole(newRole) && !isAdminRole(currentRole))) return;
    const caller = await this.prisma.user.findUnique({
      where: { id: callerId },
      select: { role: true },
    });
    if (!isAdminRole(caller?.role)) {
      throw new ForbiddenException("Administrator hisobini faqat administrator boshqara oladi");
    }
  }

  async restore(id: string, orgId: string, currentUserId?: string) {
    const existing = await this.prisma.user.findFirst({ where: { id, organizationId: orgId } });
    if (!existing) throw new NotFoundException("Foydalanuvchi topilmadi");
    await this.assertMayManage(currentUserId, undefined, existing.role);

    const restored = await this.prisma.user.update({
      where: { id },
      data: { isActive: true, deletedAt: null },
      select: {
        id: true,
        organizationId: true,
        firstName: true,
        lastName: true,
        isActive: true,
      },
    });

    await this.auditService.log({
      organizationId: orgId,
      userId: currentUserId,
      action: AuditAction.RESTORE,
      entityType: "User",
      entityId: id,
      before: { id: existing.id, firstName: existing.firstName, lastName: existing.lastName },
      after: restored,
    });

    return restored;
  }
}
