import { Module } from "@nestjs/common";
import { SetupService } from "./setup.service";
import { SetupController } from "./setup.controller";
import { AuthModule } from "../auth/auth.module";
import { AuditModule } from "../audit/audit.module";

@Module({
  imports: [AuditModule, AuthModule],
  controllers: [SetupController],
  providers: [SetupService],
  exports: [SetupService],
})
export class SetupModule {}
