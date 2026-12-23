import { Controller, Get, Post, Put, Body, Param, Request, UseGuards } from "@nestjs/common";
import { SetupService } from "./setup.service";
import { ApiTags, ApiOperation } from "@nestjs/swagger";
import { InitializeSetupDto, UpdateConfigDto } from "./dto/setup.dto";
import { JwtAuthGuard, OptionalJwtAuthGuard } from "../auth/jwt-auth.guard";
import { PermissionsGuard } from "../auth/permissions.guard";
import { RequirePermissions } from "../auth/permissions.decorator";
import { CurrentTenant } from "../auth/tenant.decorator";
import { AuthenticatedRequest } from "../types";

@ApiTags("Setup & Multi-Tenancy")
@Controller("setup")
export class SetupController {
  constructor(private readonly setupService: SetupService) {}

  @ApiOperation({ summary: "Tizim holati; kirgan foydalanuvchiga o'z tashkiloti ham beriladi" })
  @UseGuards(OptionalJwtAuthGuard)
  @Get("status")
  getStatus(@Request() req: AuthenticatedRequest) {
    return this.setupService.getStatus(req.user?.organizationId);
  }

  @ApiOperation({ summary: "Foydalanuvchi ishlay oladigan tashkilotlar ro'yxati" })
  @UseGuards(JwtAuthGuard)
  @Get("organizations")
  getOrganizations(@Request() req: AuthenticatedRequest) {
    return this.setupService.getOrganizations(req.user!);
  }

  @ApiOperation({ summary: "Aktiv tashkilotni almashtirish (faqat SUPER_ADMIN), yangi token beradi" })
  @UseGuards(JwtAuthGuard)
  @Post("switch/:id")
  switchOrganization(@Param("id") id: string, @Request() req: AuthenticatedRequest) {
    return this.setupService.switchOrganization(id, req.user!);
  }

  @ApiOperation({
    summary: "Setup Wizard: birinchi o'rnatish ochiq, keyin faqat SUPER_ADMIN tashkilot qo'shadi",
  })
  @UseGuards(OptionalJwtAuthGuard)
  @Post("initialize")
  initialize(@Body() body: InitializeSetupDto, @Request() req: AuthenticatedRequest) {
    return this.setupService.initialize(body, req.user);
  }

  @ApiOperation({ summary: "Tizim konfiguratsiyasini olish" })
  @UseGuards(JwtAuthGuard)
  @Get("config")
  getConfig(@CurrentTenant() orgId: string) {
    return this.setupService.getStatus(orgId);
  }

  @ApiOperation({ summary: "Tizim modullari va parametrlarini yangilash" })
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions("settings.manage")
  @Put("config")
  updateConfig(
    @Body() body: UpdateConfigDto,
    @CurrentTenant() orgId: string,
    @Request() req: AuthenticatedRequest
  ) {
    return this.setupService.updateConfig(body, orgId, req.user?.id);
  }

  @ApiOperation({ summary: "Mavjud universal modullar va aktiv holati ro'yxati" })
  @UseGuards(JwtAuthGuard)
  @Get("modules")
  getModules(@CurrentTenant() orgId: string) {
    return this.setupService.getModules(orgId);
  }
}
