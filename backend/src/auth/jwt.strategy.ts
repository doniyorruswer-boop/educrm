import { ForbiddenException, Injectable, UnauthorizedException } from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import { Role } from "@prisma/client";
import { ExtractJwt, Strategy } from "passport-jwt";
import { PrismaService } from "../prisma/prisma.service";
import { JwtPayload } from "../types";

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly prisma: PrismaService) {
    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      throw new Error("FATAL SECURITY ERROR: JWT_SECRET environment variable is missing!");
    }

    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: jwtSecret,
    });
  }

  // The account is read on every request, so a deactivated or demoted user loses access at once.
  async validate(payload: JwtPayload) {
    if (!payload?.sub || payload.type === "refresh") {
      throw new UnauthorizedException("Token yaroqsiz!");
    }
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        phone: true,
        role: true,
        organizationId: true,
        firstName: true,
        lastName: true,
        isActive: true,
        deletedAt: true,
      },
    });
    if (!user || !user.isActive || user.deletedAt) {
      throw new ForbiddenException("Foydalanuvchi hisobi nofaol yoki o'chirilgan");
    }
    const { isActive: _isActive, deletedAt: _deletedAt, ...account } = user;
    // Only the super admin works in several tenants; the token says which one is open now.
    if (account.role === Role.SUPER_ADMIN && payload.organizationId) {
      account.organizationId = payload.organizationId;
    }
    return account;
  }
}
