import { Module } from "@nestjs/common";
import { CliModule } from "../cli/cli.module.js";
import { SettingsController } from "./settings.controller.js";
import { SettingsService } from "./settings.service.js";

@Module({
  imports: [CliModule],
  controllers: [SettingsController],
  providers: [SettingsService],
})
export class SettingsModule {}
