import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module.js";
import { CliModule } from "../cli/cli.module.js";
import { BackupsController } from "./backups.controller.js";
import { BackupsService } from "./backups.service.js";

@Module({
  imports: [AuthModule, CliModule],
  controllers: [BackupsController],
  providers: [BackupsService],
})
export class BackupsModule {}
