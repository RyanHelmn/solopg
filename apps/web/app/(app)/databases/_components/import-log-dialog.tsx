"use client";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useImportLog } from "../_hooks/use-imports";

export function ImportLogDialog({ name, onClose }: { name: string; onClose: () => void }) {
  const log = useImportLog(name);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Import log for {name}</DialogTitle>
          <DialogDescription>{log.data?.state === "running" ? "Copying. This updates every few seconds." : log.data?.state === "failed" ? "The copy failed. The last lines say why." : log.data ? "The copy has finished." : "Loading the log."}</DialogDescription>
        </DialogHeader>
        {log.error ? (
          <p className="text-sm text-destructive">{log.error.message}</p>
        ) : (
          <pre
            tabIndex={0}
            aria-label="Import log"
            className="max-h-96 overflow-auto rounded-md border bg-muted p-3 font-mono text-xs whitespace-pre-wrap"
          >
            {log.data ? log.data.log || "No output yet." : "Loading…"}
          </pre>
        )}
      </DialogContent>
    </Dialog>
  );
}
