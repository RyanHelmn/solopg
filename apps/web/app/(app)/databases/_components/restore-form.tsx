"use client";

import { useBackups } from "../../backups/_hooks/use-backups";
import { RestorePicker } from "./restore-picker";

export function RestoreForm({ name }: { name: string }) {
  const backups = useBackups();
  if (backups.isPending) return <p className="text-muted-foreground">Loading…</p>;
  if (backups.error) return <p className="whitespace-pre-wrap text-destructive">{backups.error.message}</p>;
  const usable = backups.data.backups.filter((backup) => backup.ok).sort((a, b) => b.finished - a.finished);
  if (usable.length === 0) return <p>There is nothing to restore from yet. A restore needs one successful backup.</p>;
  return <RestorePicker name={name} backups={usable} />;
}
