import { Injectable } from "@nestjs/common";
import { assertExtension, assertNames } from "../cli/names.js";
import { SolopgCliService } from "../cli/solopg-cli.service.js";
import { type ConnectionUrls, parseConnectionUrls } from "./connection-urls.js";

interface DatabaseSummary {
  name: string;
  owner: string;
  size: string;
  exposed: boolean;
  parent: string | null;
  registered: boolean;
  created: string | null;
}

interface BranchResult extends ConnectionUrls {
  name: string;
}

interface DatabaseStats {
  sizeBytes: number;
  connections: number;
  slowQueries: { query: string; calls: number; meanMs: number; totalMs: number }[];
}

interface Extension {
  name: string;
  version: string | null;
  defaultVersion: string;
  description: string;
  locked: boolean;
}

type RestoreState = "none" | "running" | "done" | "failed";

@Injectable()
export class DatabasesService {
  constructor(private readonly cli: SolopgCliService) {}

  async list(): Promise<DatabaseSummary[]> {
    const output = await this.cli.run(["list"]);
    return output
      .split("\n")
      .filter((line) => line.trim())
      .map((line) => {
        const [name, owner, size, access, parent, registered, created] = line.split("\t");
        return {
          name,
          owner,
          size,
          exposed: access === "exposed",
          parent: parent === "-" ? null : parent,
          registered: registered === "yes",
          created: created && created !== "-" ? created : null,
        };
      });
  }

  async create(name: string): Promise<{ name: string } & ConnectionUrls> {
    assertNames(name);
    return { name, ...parseConnectionUrls(await this.cli.run(["create", name])) };
  }

  async urls(name: string): Promise<ConnectionUrls> {
    assertNames(name);
    return parseConnectionUrls(await this.cli.run(["url", name]));
  }

  async drop(name: string): Promise<void> {
    assertNames(name);
    await this.cli.run(["drop", name, "--yes"]);
  }

  async branch(name: string, branch: string, expose: boolean): Promise<BranchResult> {
    const full = `${name}_${branch}`;
    assertNames(name, branch, full);
    const args = ["branch", name, branch, ...(expose ? ["--expose"] : []), "--yes"];
    return { name: full, ...parseConnectionUrls(await this.cli.run(args)) };
  }

  async refresh(name: string, branch: string): Promise<BranchResult> {
    const full = `${name}_${branch}`;
    assertNames(name, branch, full);
    const args = ["branch", name, branch, "--refresh", "--yes"];
    return { name: full, ...parseConnectionUrls(await this.cli.run(args)) };
  }

  async expose(name: string): Promise<void> {
    assertNames(name);
    await this.cli.run(["expose", name]);
  }

  async unexpose(name: string): Promise<void> {
    assertNames(name);
    await this.cli.run(["unexpose", name]);
  }

  async stats(name: string): Promise<DatabaseStats> {
    assertNames(name);
    return JSON.parse(await this.cli.run(["stats", name])) as DatabaseStats;
  }

  async extensions(name: string): Promise<Extension[]> {
    assertNames(name);
    return JSON.parse(await this.cli.run(["extension", name])) as Extension[];
  }

  async setExtension(name: string, extension: string, on: boolean): Promise<void> {
    assertNames(name);
    assertExtension(extension);
    await this.cli.run(["extension", name, on ? "on" : "off", extension]);
  }

  async rotate(name: string): Promise<ConnectionUrls> {
    assertNames(name);
    return parseConnectionUrls(await this.cli.run(["rotate", name, "--yes"]));
  }

  async startRestore(name: string, time: string, replace: boolean): Promise<void> {
    assertNames(name, `${name}_restored`);
    await this.cli.run(["restore-db", name, "--time", time, "--start", ...(replace ? ["--replace", "--yes"] : [])]);
  }

  async restore(name: string): Promise<{ state: RestoreState; log: string }> {
    assertNames(name);
    const output = await this.cli.run(["restore-db", name, "--status"]);
    const end = output.indexOf("\n");
    return { state: output.slice(0, end).replace("state=", "") as RestoreState, log: output.slice(end + 1) };
  }
}
