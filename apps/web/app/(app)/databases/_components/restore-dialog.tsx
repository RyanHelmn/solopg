"use client";

import { LoaderCircleIcon } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useDatabases } from "../_hooks/use-databases";
import { useRestore } from "../_hooks/use-restore";
import { RestoreForm } from "./restore-form";
import { RestoredCopy } from "./restored-copy";

export function RestoreDialog({ name, onClose }: { name: string; onClose: () => void }) {
  const restored = `${name}_restored`;
  const { data, error } = useRestore(name, onClose);
  const copy = useDatabases().data?.find((database) => database.name === restored);
  const ready = !!copy && data?.state !== "running";
  const log = data?.log && (
    <pre tabIndex={0} aria-label="Restore log" className="max-h-64 overflow-auto rounded-md border bg-muted p-3 font-mono text-xs whitespace-pre-wrap">
      {data.log}
    </pre>
  );
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{ready ? `${restored} is ready` : `Restore ${name} to a point in time`}</DialogTitle>
          <DialogDescription>
            {ready
              ? `A copy of ${name} with its own user and password. Delete it when you are done: it has to go before ${name} can be restored to another time.`
              : `Brings back ${name} as it was at the point you pick, into a new database or in place of ${name} itself.`}
          </DialogDescription>
        </DialogHeader>
        <div aria-live="polite" className="grid gap-4 text-sm">
          {error && <p className="whitespace-pre-wrap text-destructive">{error.message}</p>}
          {!data && !error && <p className="text-muted-foreground">Loading…</p>}
          {data?.state === "running" ? (
            <p className="flex items-center gap-2">
              <LoaderCircleIcon className="size-4 shrink-0 animate-spin" aria-hidden />
              Restoring. This updates every few seconds, and it carries on if you close this window.
            </p>
          ) : copy ? (
            <RestoredCopy name={restored} exposed={copy.exposed} />
          ) : (
            data && (
              <>
                {data.state === "failed" && <p className="text-destructive">The last restore failed. The last lines of the log say why.</p>}
                {data.state === "done" && <p>The last restore of {name} finished.</p>}
                <RestoreForm name={name} />
              </>
            )
          )}
        </div>
        {ready ? (
          log && (
            <details className="text-sm">
              <summary className="w-fit cursor-pointer rounded-sm text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring">Restore log</summary>
              <div className="mt-2">{log}</div>
            </details>
          )
        ) : (
          (data?.state === "running" || data?.state === "failed") && log
        )}
      </DialogContent>
    </Dialog>
  );
}
