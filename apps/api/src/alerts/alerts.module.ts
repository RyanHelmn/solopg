import { Module } from "@nestjs/common";
import { CliModule } from "../cli/cli.module.js";
import { AlertsController } from "./alerts.controller.js";
import { AlertsService } from "./alerts.service.js";

@Module({
  imports: [CliModule],
  controllers: [AlertsController],
  providers: [AlertsService],
})
export class AlertsModule {}
