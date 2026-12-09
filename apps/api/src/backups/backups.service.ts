import { Inject, Injectable } from "@nestjs/common";
import { SolopgCliService } from "../cli/solopg-cli.service.js";
import { ENV, type Env } from "../startup/env.js";
import type { UpdateS3Dto } from "./dto/update-s3.dto.js";

interface Backup {
  label: string;
  type: string;
  started: number;
  finished: number;
  size: number;
  repoSize: number;
  ok: boolean;
}

interface Backups {
  method: "local" | "s3" | "other";
  s3: { endpoint: string; region: string; bucket: string; path: string; key: string; secret: boolean; retentionDays: number };
  schedule: string[];
  job: string;
  repository: { ok: boolean; message: string; encrypted: boolean };
  backups: Backup[];
}

interface Stanza {
  status?: { code?: number; message?: string };
  cipher?: string;
  backup?: {
    label: string;
    type: string;
    error?: boolean;
    timestamp: { start: number; stop: number };
    info: { size: number; repository: { delta: number } };
  }[];
}

function stanza(json: string): Stanza {
  try {
    return (JSON.parse(json) as Stanza[])[0] ?? {};
  } catch {
    return {};
  }
}

function parse(output: string): Backups {
  const lines = output.split("\n");
  const value = (key: string) => lines.find((line) => line.startsWith(`${key}=`))?.slice(key.length + 1) ?? "";
  const method = value("METHOD");
  const info = stanza(value("info"));
  return {
    method: method === "local" ? "local" : method === "solopg" ? "s3" : "other",
    s3: {
      endpoint: value("S3_ENDPOINT"),
      region: value("S3_REGION"),
      bucket: value("S3_BUCKET"),
      path: value("S3_PATH"),
      key: value("S3_KEY"),
      secret: value("S3_KEY_SECRET") !== "",
      retentionDays: Number(value("RETENTION_DAYS")),
    },
    schedule: lines.filter((line) => line.startsWith("schedule\t")).map((line) => line.slice(9)),
    job: value("job"),
    repository: {
      ok: info.status?.code === 0,
      message: info.status?.message ?? "pgBackRest did not answer",
      encrypted: !!info.cipher && info.cipher !== "none",
    },
    backups: (info.backup ?? [])
      .map((b) => ({
        label: b.label,
        type: b.type,
        started: b.timestamp.start,
        finished: b.timestamp.stop,
        size: b.info.size,
        repoSize: b.info.repository.delta,
        ok: !b.error,
      }))
      .reverse(),
  };
}

@Injectable()
export class BackupsService {
  constructor(
    private readonly cli: SolopgCliService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async get(): Promise<Backups> {
    return parse(await this.cli.run(["backup"]));
  }

  async s3(body: UpdateS3Dto): Promise<Backups & { passphraseCreated: boolean; passphrase: string | null }> {
    const lines = [
      `S3_ENDPOINT=${body.endpoint}`,
      `S3_REGION=${body.region}`,
      `S3_BUCKET=${body.bucket}`,
      `S3_PATH=${body.path}`,
      `S3_KEY=${body.key}`,
      `RETENTION_DAYS=${body.retentionDays}`,
    ];
    if (body.secret !== undefined) lines.push(`S3_KEY_SECRET=${body.secret}`);
    const output = await this.cli.run(["backup", "s3"], `${lines.join("\n")}\n`);
    const passphrase = output.match(/^passphrase=(.+)$/m)?.[1];
    const encrypted = /^https:\/\/|^http:\/\/localhost[:/]/.test(`${this.env.webOrigin}/`);
    return { ...(await this.get()), passphraseCreated: !!passphrase, passphrase: (encrypted && passphrase) || null };
  }

  async now(): Promise<void> {
    await this.cli.run(["backup", "now"]);
  }

  async log(): Promise<{ log: string }> {
    return { log: await this.cli.run(["backup", "log"]) };
  }
}
