import { z } from "zod";

const whole = (label: string, min: number, max: number) =>
  z
    .number({ error: `${label} must be a whole number.` })
    .int(`${label} must be a whole number.`)
    .min(min, `${label} must be between ${min} and ${max}.`)
    .max(max, `${label} must be between ${min} and ${max}.`);

const email = z.string().refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Enter an email address.");

export const alertsSchema = z.object({
  webhook: z.string().refine((v) => v === "" || v.startsWith("https://"), "The address must start with https://"),
  clearWebhook: z.boolean(),
  smtpUrl: z.string().refine((v) => v === "" || /^smtps?:\/\//.test(v), "The server must start with smtp:// or smtps://"),
  smtpUser: z.string(),
  smtpPassword: z.string(),
  clearSmtpPassword: z.boolean(),
  mailFrom: email,
  mailTo: email,
  diskPercent: whole("Disk usage", 50, 99),
  backupHours: whole("Backup age", 1, 720),
  certDays: whole("Certificate time", 1, 90),
});

export type AlertsValues = z.infer<typeof alertsSchema>;
