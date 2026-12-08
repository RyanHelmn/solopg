import { resolve4 } from "node:dns/promises";
import { isIPv4 } from "node:net";
import { networkInterfaces } from "node:os";
import { ForbiddenException, Injectable } from "@nestjs/common";
import { SolopgCliService } from "../cli/solopg-cli.service.js";

@Injectable()
export class SettingsService {
  constructor(private readonly cli: SolopgCliService) {}

  async get(): Promise<Record<string, string>> {
    return parseSettings(await this.cli.run(["config"]));
  }

  resolve4 = (host: string) => resolve4(host);

  async publicDns(): Promise<{ host: string; addresses: string[]; pointsHere: boolean }> {
    const host = (await this.get()).PUBLIC_HOST ?? "";
    if (!host) return { host, addresses: [], pointsHere: false };
    const addresses = isIPv4(host) ? [host] : await this.resolve4(host).catch(() => []);
    const own = Object.values(networkInterfaces()).flatMap((list) => list ?? []).map(({ address }) => address);
    return { host, addresses, pointsHere: addresses.some((address) => own.includes(address)) };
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
    if (key === "DASHBOARD_HOST" || key === "DASHBOARD_EMAIL") {
      throw new ForbiddenException(
        `${key} is set on the server: run 'solopg config set ${key} <value>' then 'solopg setup-dashboard'`,
      );
    }
    if (key === "WEB_PORT" && (await this.get()).DASHBOARD_HOST) {
      throw new ForbiddenException(
        "The dashboard port cannot be changed here while the dashboard has a public hostname. Run 'solopg config set WEB_PORT <port>' then 'solopg setup-dashboard' on the server",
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
