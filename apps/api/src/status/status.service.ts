import { Injectable } from "@nestjs/common";
import { SolopgCliService } from "../cli/solopg-cli.service.js";

@Injectable()
export class StatusService {
  constructor(private readonly cli: SolopgCliService) {}

  async get(): Promise<Record<string, string>> {
    const output = await this.cli.run(["status"]);
    const status: Record<string, string> = {};
    for (const line of output.split("\n")) {
      if (line.startsWith("databases:")) break;
      const separator = line.indexOf("=");
      if (separator > 0) status[line.slice(0, separator)] = line.slice(separator + 1);
    }
    return status;
  }
}
