"use client";

import { LoaderCircleIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useBackupNow, type Backups } from "../_hooks/use-backups";
import { BackupLogDialog } from "./backup-log-dialog";

const STATE_TEXT = {
  none: "No backup has been started from this page.",
  running: "A full backup is running. This can take a while.",
  done: "The last full backup finished.",
  failed: "The last full backup failed. The log shows why.",
};

export function BackupJob({ job }: { job: Backups["job"] }) {
  const start = useBackupNow();
  const [logOpen, setLogOpen] = useState(false);
  const running = job === "running";
  return (
    <section aria-labelledby="backup-job">
      <h2 id="backup-job" className="mb-3 text-sm font-medium text-muted-foreground">
        Full backup
      </h2>
      <div className="grid gap-3 rounded-lg border bg-card px-5 py-4">
        <p aria-live="polite" className="text-sm">
          {STATE_TEXT[job]}
        </p>
        {start.error && <p className="text-sm whitespace-pre-wrap text-destructive">{start.error.message}</p>}
        <div className="flex flex-wrap gap-2">
          <Button type="button" disabled={running || start.isPending} onClick={() => start.mutate()}>
            {running && <LoaderCircleIcon className="animate-spin" aria-hidden />}
            Back up now
          </Button>
          <Button type="button" variant="outline" onClick={() => setLogOpen(true)}>
            View log
          </Button>
        </div>
      </div>
      {logOpen && <BackupLogDialog onClose={() => setLogOpen(false)} />}
    </section>
  );
}
