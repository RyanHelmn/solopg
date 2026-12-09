import { Injectable, ServiceUnavailableException } from "@nestjs/common";
import { SolopgCliService } from "../cli/solopg-cli.service.js";

const RELEASE = "https://api.github.com/repos/RyanHelmn/solopg/releases/latest";

@Injectable()
export class UpdateService {
  private latest = "";
  private checkedAt = 0;

  constructor(private readonly cli: SolopgCliService) {}

  fetchLatest = async (): Promise<string> => {
    const res = await fetch(RELEASE, { headers: { accept: "application/vnd.github+json" } });
    const tag: unknown = res.ok ? ((await res.json()) as { tag_name?: unknown }).tag_name : "";
    return typeof tag === "string" && /^[A-Za-z0-9._-]+$/.test(tag) ? tag : "";
  };

  async get(fresh = false): Promise<{ installed: string; latest: string; available: boolean; updating: boolean }> {
    const output = await this.cli.run(["version"]);
    const installed = /^version=(.*)$/m.exec(output)?.[1] ?? "";
    if (fresh || Date.now() - this.checkedAt > 3_600_000) {
      this.latest = await this.fetchLatest().catch(() => {
        if (fresh) throw new ServiceUnavailableException("Could not reach GitHub to check for a new release.");
        return this.latest;
      });
      this.checkedAt = Date.now();
    }
    return {
      installed,
      latest: this.latest,
      available: !!this.latest && installed !== this.latest,
      updating: /^updating=yes$/m.test(output),
    };
  }

  async start(): Promise<void> {
    await this.cli.run(["update-start"]);
  }
}
