import { Module } from "@nestjs/common";
import { CliModule } from "../cli/cli.module.js";
import { StatusController } from "./status.controller.js";
import { StatusService } from "./status.service.js";
import { UpdateController } from "./update.controller.js";
import { UpdateService } from "./update.service.js";

@Module({
  imports: [CliModule],
  controllers: [StatusController, UpdateController],
  providers: [StatusService, UpdateService],
})
export class StatusModule {}
