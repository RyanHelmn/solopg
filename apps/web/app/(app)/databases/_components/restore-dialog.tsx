"use client";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useDatabases } from "../_hooks/use-databases";
import { useRestore } from "../_hooks/use-restore";
import { RestoreForm } from "./restore-form";
import { RestoredCopy } from "./restored-copy";

export function RestoreDialog({ name, onClose }: { name: string; onClose: () => void }) {
  const restored = `${name}_restored`;
  const { data, error } = useRestore(name);
  const copy = useDatabases().data?.find((database) => database.name === restored);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Restore {name} to a point in time</DialogTitle>
          <DialogDescription>
            Copies {name} as it was at a time you pick into a new database, {restored}. {name} itself and every other database stay as they are.
          </DialogDescription>
        </DialogHeader>
        <div aria-live="polite" className="grid gap-4 text-sm">
          {error && <p className="whitespace-pre-wrap text-destructive">{error.message}</p>}
          {!data && !error && <p className="text-muted-foreground">Loading…</p>}
          {data?.state === "running" ? (
            <p>Restoring. This updates every few seconds, and it carries on if you close this window.</p>
          ) : copy ? (
            <RestoredCopy name={restored} parent={name} exposed={copy.exposed} />
          ) : (
            data && (
              <>
                {data.state === "failed" && <p className="text-destructive">The last restore failed. The last lines of the log say why.</p>}
                <RestoreForm name={name} />
              </>
            )
          )}
        </div>
        {data?.log && (data.state === "running" || data.state === "failed" || copy) && (
          <pre tabIndex={0} aria-label="Restore log" className="max-h-64 overflow-auto rounded-md border bg-muted p-3 font-mono text-xs whitespace-pre-wrap">
            {data.log}
          </pre>
        )}
      </DialogContent>
    </Dialog>
  );
}
