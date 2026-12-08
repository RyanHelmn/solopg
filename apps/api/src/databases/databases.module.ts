import { Module } from "@nestjs/common";
import { CliModule } from "../cli/cli.module.js";
import { DatabasesController } from "./databases.controller.js";
import { DatabasesService } from "./databases.service.js";

@Module({
  imports: [CliModule],
  controllers: [DatabasesController],
  providers: [DatabasesService],
})
export class DatabasesModule {}
