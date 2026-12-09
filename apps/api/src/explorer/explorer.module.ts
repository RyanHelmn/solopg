import { Module } from "@nestjs/common";
import { CliModule } from "../cli/cli.module.js";
import { ExplorerController } from "./explorer.controller.js";
import { ExplorerService } from "./explorer.service.js";
import { PG_CONNECT, connectPg } from "./pg-connection.js";

@Module({
  imports: [CliModule],
  controllers: [ExplorerController],
  providers: [{ provide: PG_CONNECT, useValue: connectPg }, ExplorerService],
})
export class ExplorerModule {}
