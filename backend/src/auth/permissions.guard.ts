import {
  BadRequestException,
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { PERMISSIONS_KEY } from "./permissions.decorator";
import { PrismaService } from "../prisma/prisma.service";
import { Role, PermissionScope } from "@prisma/client";
import { DEFAULT_ROLE_PERMISSIONS } from "../constants/roles.constants";

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private prisma: PrismaService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      throw new ForbiddenException("Avtorizatsiyadan o'tilmagan");
    }

    // Super Admin & Admin have all permissions with ORGANIZATION scope
    if (user.role === Role.SUPER_ADMIN || user.role === Role.ADMIN) {
      await this.assertOwnBranch(request);
      request.permissionScope = PermissionScope.ORGANIZATION;
      request.isOrgAdmin = true;
      request.userBranches = [];
      return true;
    }

    // Fetch user with customRole & userBranches
    const dbUser = await this.prisma.user.findUnique({
      where: { id: user.id },
      include: {
        customRole: {
          include: {
            permissions: {
              include: {
                permission: true,
              },
            },
          },
        },
        userBranches: {
          include: {
            branch: true,
          },
        },
      },
    });

    if (!dbUser || !dbUser.isActive || dbUser.deletedAt) {
      throw new ForbiddenException("Foydalanuvchi hisobi nofaol yoki o'chirilgan");
    }

    // Attach user branches to request for branch filtering
    request.userBranches = dbUser.userBranches || [];

    let grantedCodes: { code: string; scope: PermissionScope }[] = [];

    // Strict Priority Order:
    // 1. If user has customRole assigned, use ONLY database permissions (even if empty)
    // 2. If user has NO customRole, use built-in defaultRolePerms fallback
    if (dbUser.customRole) {
      grantedCodes = (dbUser.customRole.permissions || []).map((p) => ({
        code: p.permission.code,
        scope: p.scope,
      }));
    } else {
      const rolePerms = DEFAULT_ROLE_PERMISSIONS[user.role] || [];
      const defaultScope =
        user.role === Role.BRANCH_MANAGER || user.role === Role.TEACHER
          ? PermissionScope.BRANCH
          : PermissionScope.ORGANIZATION;

      grantedCodes = rolePerms.map((code) => ({
        code,
        scope: defaultScope,
      }));
    }

    const checkPermission = (required: string) => {
      const match = grantedCodes.find(
        (g) =>
          g.code === "*" ||
          g.code === required ||
          (g.code.endsWith(".*") && required.startsWith(g.code.replace(".*", "")))
      );
      return match || null;
    };

    let dominantScope: PermissionScope = PermissionScope.ORGANIZATION;

    for (const reqPerm of requiredPermissions) {
      const match = checkPermission(reqPerm);
      if (!match) {
        throw new ForbiddenException(`Sizda ushbu amalni bajarish uchun ruxsat yo'q: (${reqPerm})`);
      }
      dominantScope = match.scope;
    }

    request.permissionScope = dominantScope;
    request.isOrgAdmin = user.role === Role.SUPER_ADMIN || user.role === Role.ADMIN;
    return true;
  }

  // Admins are not limited to their own branches, so a branch of another tenant is stopped here.
  private async assertOwnBranch(request: {
    user: { organizationId?: string };
    body?: { branchId?: unknown };
    query?: { branchId?: unknown };
    headers: Record<string, unknown>;
  }) {
    const ids = [
      request.body?.branchId,
      request.query?.branchId,
      request.headers["x-branch-id"],
    ].filter((id): id is string => typeof id === "string" && id !== "");
    const unique = [...new Set(ids)];
    if (unique.length === 0) return;

    const own = await this.prisma.branch.count({
      where: { id: { in: unique }, organizationId: request.user.organizationId },
    });
    if (own !== unique.length) {
      throw new BadRequestException("Filial topilmadi yoki ushbu tashkilotga tegishli emas");
    }
  }
}
