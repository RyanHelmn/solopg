import { Injectable } from "@nestjs/common";
import { SolopgCliService } from "../cli/solopg-cli.service.js";
import type { UpdateAlertsDto } from "./dto/update-alerts.dto.js";

interface Alerts {
  webhook: boolean;
  smtpUrl: string;
  smtpUser: string;
  smtpPassword: boolean;
  mailFrom: string;
  mailTo: string;
  diskPercent: number;
  backupHours: number;
  certDays: number;
  checks: { name: string; ok: boolean; detail: string }[];
}

function parse(output: string): Alerts {
  const lines = output.split("\n");
  const value = (key: string) => lines.find((line) => line.startsWith(`${key}=`))?.slice(key.length + 1) ?? "";
  return {
    webhook: value("ALERT_WEBHOOK") !== "",
    smtpUrl: value("SMTP_URL"),
    smtpUser: value("SMTP_USER"),
    smtpPassword: value("SMTP_PASSWORD") !== "",
    mailFrom: value("MAIL_FROM"),
    mailTo: value("MAIL_TO"),
    diskPercent: Number(value("DISK_PERCENT")),
    backupHours: Number(value("BACKUP_HOURS")),
    certDays: Number(value("CERT_DAYS")),
    checks: lines
      .filter((line) => line.startsWith("check\t"))
      .map((line) => {
        const [, name, state, detail] = line.split("\t");
        return { name, ok: state === "ok", detail };
      }),
  };
}

@Injectable()
export class AlertsService {
  constructor(private readonly cli: SolopgCliService) {}

  async get(): Promise<Alerts> {
    return parse(await this.cli.run(["alerts"]));
  }

  async update(body: UpdateAlertsDto): Promise<Alerts> {
    const lines = [
      `SMTP_URL=${body.smtpUrl}`,
      `SMTP_USER=${body.smtpUser}`,
      `MAIL_FROM=${body.mailFrom}`,
      `MAIL_TO=${body.mailTo}`,
      `DISK_PERCENT=${body.diskPercent}`,
      `BACKUP_HOURS=${body.backupHours}`,
      `CERT_DAYS=${body.certDays}`,
    ];
    if (body.webhook !== undefined) lines.push(`ALERT_WEBHOOK=${body.webhook}`);
    if (body.smtpPassword !== undefined) lines.push(`SMTP_PASSWORD=${body.smtpPassword}`);
    return parse(await this.cli.run(["alerts", "set"], `${lines.join("\n")}\n`));
  }

  async test(): Promise<void> {
    await this.cli.run(["alerts", "test"]);
  }
}
