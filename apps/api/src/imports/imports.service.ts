import { Injectable } from "@nestjs/common";
import { assertNames } from "../cli/names.js";
import { SolopgCliService } from "../cli/solopg-cli.service.js";

type ImportState = "running" | "done" | "failed";

@Injectable()
export class ImportsService {
  constructor(private readonly cli: SolopgCliService) {}

  async start(name: string, url: string): Promise<void> {
    assertNames(name);
    await this.cli.run(["import", name, "--start"], `${url}\n`);
  }

  async list(): Promise<{ name: string; state: ImportState }[]> {
    const output = await this.cli.run(["import-status"]);
    return output
      .split("\n")
      .filter((line) => line.trim())
      .map((line) => {
        const [name, state] = line.split("\t");
        return { name, state: state as ImportState };
      });
  }

  async clear(name: string): Promise<void> {
    assertNames(name);
    await this.cli.run(["import-status", name, "--clear"]);
  }

  async get(name: string): Promise<{ state: ImportState; log: string }> {
    assertNames(name);
    const output = await this.cli.run(["import-status", name]);
    const end = output.indexOf("\n");
    return { state: output.slice(0, end).replace("state=", "") as ImportState, log: output.slice(end + 1) };
  }
}
