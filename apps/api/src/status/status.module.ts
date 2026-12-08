import { Module } from "@nestjs/common";
import { CliModule } from "../cli/cli.module.js";
import { StatusController } from "./status.controller.js";
import { StatusService } from "./status.service.js";

@Module({
  imports: [CliModule],
  controllers: [StatusController],
  providers: [StatusService],
})
export class StatusModule {}
