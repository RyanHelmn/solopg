import { Module } from "@nestjs/common";
import { CliModule } from "../cli/cli.module.js";
import { ImportsController } from "./imports.controller.js";
import { ImportsService } from "./imports.service.js";

@Module({
  imports: [CliModule],
  controllers: [ImportsController],
  providers: [ImportsService],
})
export class ImportsModule {}
