import { ForbiddenException, Injectable } from "@nestjs/common";
import { SolopgCliService } from "../cli/solopg-cli.service.js";

@Injectable()
export class SettingsService {
  constructor(private readonly cli: SolopgCliService) {}

  async get(): Promise<Record<string, string>> {
    return parseSettings(await this.cli.run(["config"]));
  }

  async set(key: string, value: string): Promise<Record<string, string>> {
    if (key === "PIGSTY_HOME") {
      throw new ForbiddenException(
        "PIGSTY_HOME can only be changed with the solopg command on the server",
      );
    }
    if (key === "PG_PORT" || key === "POOLER_PORT") {
      throw new ForbiddenException(
        `${key} is read from Pigsty and cannot be changed here. If the port changed in Pigsty, run 'solopg config set ${key} <port>' on the server`,
      );
    }
    return parseSettings(await this.cli.run(["config", "set", key, value]));
  }
}

function parseSettings(output: string): Record<string, string> {
  const settings: Record<string, string> = {};
  for (const line of output.split("\n")) {
    const separator = line.indexOf("=");
    if (separator > 0) settings[line.slice(0, separator)] = line.slice(separator + 1);
  }
  return settings;
}
