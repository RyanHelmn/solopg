"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircleIcon } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSaveS3, type Backups } from "../_hooks/use-backups";
import { backupSchema, type BackupValues } from "./backup-schema";
import { PassphraseDialog } from "./passphrase-dialog";

type Field = { name: keyof BackupValues; label: string; help: string; type?: string };

const FIELDS: Field[] = [
  { name: "endpoint", label: "Endpoint", help: "The host name only, for example s3.eu-central-1.amazonaws.com. Leave out https://." },
  { name: "region", label: "Region", help: "The region your storage provider gives you." },
  { name: "bucket", label: "Bucket", help: "The bucket must already exist." },
  { name: "path", label: "Folder", help: "A folder inside the bucket where the backups are kept." },
  { name: "key", label: "Access key", help: "The access key ID of a key that can read and write the bucket." },
  { name: "secret", label: "Secret key", help: "The secret that goes with the access key.", type: "password" },
  { name: "retentionDays", label: "Keep backups for (days)", help: "A whole number of days, from 1 to 365." },
];

export function S3Form({ backups }: { backups: Backups }) {
  const { method, s3 } = backups;
  const save = useSaveS3();
  const [shown, setShown] = useState<{ passphrase: string | null } | null>(null);
  const disabled = method === "other";
  const prefill = method === "s3";
  const secretStored = prefill && s3.secret;
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<BackupValues>({
    resolver: zodResolver(backupSchema(secretStored)),
    defaultValues: {
      endpoint: prefill ? s3.endpoint : "",
      region: prefill ? s3.region : "",
      bucket: prefill ? s3.bucket : "",
      path: prefill ? s3.path : "pgbackrest",
      key: prefill ? s3.key : "",
      secret: "",
      retentionDays: String(prefill ? s3.retentionDays : 14),
    },
  });

  return (
    <section aria-labelledby="backup-s3">
      <h2 id="backup-s3" className="mb-3 text-sm font-medium text-muted-foreground">
        {prefill ? "Storage settings" : "Move backups to S3-compatible storage"}
      </h2>
      <form
        noValidate
        className="grid gap-5 rounded-lg border bg-card px-5 py-5"
        onSubmit={handleSubmit(({ secret, retentionDays, ...values }) =>
          save.mutate(
            { ...values, ...(secret ? { secret } : {}), retentionDays: Number(retentionDays) },
            { onSuccess: (result) => result.passphraseCreated && setShown({ passphrase: result.passphrase }) },
          ),
        )}
      >
        {FIELDS.map(({ name, label, help, type }) => (
          <div key={name} className="grid gap-2 sm:grid-cols-[14rem_1fr] sm:gap-6">
            <Label htmlFor={`s3-${name}`} className="content-start">
              {label}
            </Label>
            <div className="grid gap-1.5">
              <Input
                id={`s3-${name}`}
                type={type}
                autoComplete={type === "password" ? "new-password" : "off"}
                disabled={disabled || save.isPending}
                placeholder={name === "secret" && secretStored ? "A secret key is stored" : undefined}
                aria-invalid={!!errors[name]}
                aria-describedby={`s3-${name}-note`}
                {...register(name)}
              />
              <div id={`s3-${name}-note`} className="grid gap-1 text-sm">
                {errors[name] && <p className="text-destructive">{errors[name].message}</p>}
                <p className="text-muted-foreground">
                  {name === "secret" && secretStored ? "Leave this blank to keep the stored secret key." : help}
                </p>
              </div>
            </div>
          </div>
        ))}
        {method === "local" && (
          <p className="text-sm text-muted-foreground">
            Backups will stop going to this server&apos;s disk. The backups already there stay, but no new ones are
            added to them. A first full backup to the bucket starts straight away.
          </p>
        )}
        <div className="flex flex-wrap items-center justify-end gap-4">
          <p aria-live="polite" className="text-sm whitespace-pre-wrap text-destructive">
            {save.error?.message}
          </p>
          <Button type="submit" disabled={disabled || save.isPending}>
            {save.isPending && <LoaderCircleIcon className="animate-spin" aria-hidden />}
            {save.isPending ? "Saving…" : "Save"}
          </Button>
        </div>
      </form>
      {shown && <PassphraseDialog passphrase={shown.passphrase} onClose={() => {
            setShown(null);
            save.reset();
          }} />}
    </section>
  );
}
