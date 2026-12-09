"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useBackupLog } from "../_hooks/use-backups";

export function BackupLogDialog({ onClose }: { onClose: () => void }) {
  const { data, error, isPending, refetch } = useBackupLog();
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Backup log</DialogTitle>
          <DialogDescription>The output of the last backup started from this page.</DialogDescription>
        </DialogHeader>
        {error ? (
          <div className="grid gap-2 text-sm">
            <p className="text-destructive">{error.message}</p>
            <div>
              <Button variant="outline" size="sm" onClick={() => refetch()}>
                Try again
              </Button>
            </div>
          </div>
        ) : isPending ? (
          <p className="text-sm text-muted-foreground">Loading log…</p>
        ) : (
          <pre className="max-h-96 overflow-auto rounded-md border bg-muted p-3 font-mono text-xs whitespace-pre-wrap">
            {data.log || "The log is empty."}
          </pre>
        )}
      </DialogContent>
    </Dialog>
  );
}
