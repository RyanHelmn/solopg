import { Module } from "@nestjs/common";
import { EXEC_FILE, SolopgCliService, nodeExecFile } from "./solopg-cli.service.js";

@Module({
  providers: [{ provide: EXEC_FILE, useValue: nodeExecFile }, SolopgCliService],
  exports: [SolopgCliService],
})
export class CliModule {}
