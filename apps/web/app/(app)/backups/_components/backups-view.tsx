"use client";

import { QueryError } from "@/components/query-error";
import { useBackups } from "../_hooks/use-backups";
import { BackupHealth } from "./backup-health";
import { BackupJob } from "./backup-job";
import { RestoreGuide } from "./restore-guide";
import { S3Form } from "./s3-form";

export function BackupsView({ section }: { section: "overview" | "storage" | "restore" }) {
  const { data, error, isPending, refetch } = useBackups();
  if (error && !data) return <QueryError title="Could not load the backups" error={error} onRetry={() => refetch()} />;
  if (isPending) return <p className="text-sm text-muted-foreground">Loading backups…</p>;
  if (section === "storage") return <S3Form backups={data} />;
  if (section === "restore") return <RestoreGuide backups={data.backups} />;
  return (
    <div className="grid gap-8">
      <BackupHealth data={data} />
      <BackupJob job={data.job} />
    </div>
  );
}
