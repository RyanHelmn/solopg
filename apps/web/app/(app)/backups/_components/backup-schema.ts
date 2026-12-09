import { z } from "zod";

export function backupSchema(secretStored: boolean) {
  return z.object({
    endpoint: z.string().regex(/^(?![0-9.]+$)(?=.*\.)[A-Za-z0-9.-]{1,253}$/, "Enter the host name only, without https://. An IP address will not work."),
    region: z.string().regex(/^[a-z0-9-]{1,32}$/, "Use lowercase letters, digits and dashes, up to 32."),
    bucket: z.string().regex(/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/, "Enter a valid bucket name: 3 to 63 lowercase letters, digits, dots or dashes."),
    path: z
      .string()
      .max(200, "Use 200 characters or fewer.")
      .regex(/^[A-Za-z0-9._-]+(\/[A-Za-z0-9._-]+)*$/, "Use letters, digits . _ - and / between folder names."),
    key: z.string().regex(/^[A-Za-z0-9]{1,128}$/, "Use letters and digits only."),
    secret: secretStored
      ? z.string().regex(/^([A-Za-z0-9/+=_-]{1,128})?$/, "Use letters, digits and / + = _ - only.")
      : z.string().regex(/^[A-Za-z0-9/+=_-]{1,128}$/, "Enter the secret key. Use letters, digits and / + = _ - only."),
    retentionDays: z
      .string()
      .regex(/^\d+$/, "Enter a whole number of days.")
      .refine((v) => Number(v) >= 1 && Number(v) <= 365, "Enter a number from 1 to 365."),
  });
}

export type BackupValues = z.infer<ReturnType<typeof backupSchema>>;
