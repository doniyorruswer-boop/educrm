import { AuthenticatedRequest } from "../../types";
import { Controller, Get, Post, Body, Query, UseGuards, Request } from "@nestjs/common";
import { ActivitiesService } from "../services/activities.service";
import { JwtAuthGuard } from "../../auth/jwt-auth.guard";
import { PermissionsGuard } from "../../auth/permissions.guard";
import { ModuleGuard } from "../../auth/module.guard";
import { RequirePermissions } from "../../auth/permissions.decorator";
import { RequireModule } from "../../auth/module.decorator";
import { CurrentTenant } from "../../auth/tenant.decorator";
import { CurrentBranch } from "../../auth/branch.decorator";
import { BranchContext } from "../../auth/branch-access";
import { CreateActivityDto, QueryActivityDto } from "../dto/activity.dto";

@UseGuards(JwtAuthGuard, ModuleGuard, PermissionsGuard)
@RequireModule("CRM", "LEADS")
@Controller("crm/activities")
export class ActivitiesController {
  constructor(private readonly activitiesService: ActivitiesService) {}

  @Get()
  @RequirePermissions("crm.view")
  findAll(
    @CurrentTenant() orgId: string,
    @CurrentBranch() branchCtx: BranchContext,
    @Query() query: QueryActivityDto
  ) {
    return this.activitiesService.findAll({ ...query, orgId }, branchCtx);
  }

  @Post()
  @RequirePermissions("crm.create")
  create(
    @Body() body: CreateActivityDto,
    @CurrentTenant() orgId: string,
    @CurrentBranch() branchCtx: BranchContext,
    @Request() req: AuthenticatedRequest
  ) {
    return this.activitiesService.create(body, orgId, branchCtx, req.user?.id);
  }
}
