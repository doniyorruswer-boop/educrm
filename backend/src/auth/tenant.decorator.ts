import { createParamDecorator, ExecutionContext, UnauthorizedException } from "@nestjs/common";

// PHASE_1: the tenant comes from the verified token only, never from headers, query or body.
export const CurrentTenant = createParamDecorator((_data: unknown, ctx: ExecutionContext): string => {
  const orgId = ctx.switchToHttp().getRequest().user?.organizationId;
  if (!orgId) {
    throw new UnauthorizedException("Organization context missing");
  }
  return orgId;
});
