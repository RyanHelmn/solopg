"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useDismissImport, useImports } from "../_hooks/use-imports";
import { ImportLogDialog } from "./import-log-dialog";

export function ImportsList() {
  const imports = useImports();
  const dismiss = useDismissImport();
  const [viewing, setViewing] = useState<string | null>(null);
  const shown = imports.data?.filter((i) => i.state !== "done") ?? [];
  if (shown.length === 0) return null;
  return (
    <>
      <ul aria-label="Imports" className="mb-6 divide-y rounded-lg border bg-card">
        {shown.map((entry) => (
          <li key={entry.name} className="flex items-center justify-between gap-4 px-4 py-3">
            <div className="min-w-0">
              <p className="truncate font-medium">{entry.name}</p>
              <p className={entry.state === "failed" ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>
                {entry.state === "failed" ? "Failed" : "Copying…"}
              </p>
              {entry.state === "failed" && (
                <p className="text-sm text-muted-foreground">The log says why. If a database was created, delete it before importing again.</p>
              )}
            </div>
            <div className="flex shrink-0 gap-2">
              <Button variant="outline" size="sm" aria-label={`View log for ${entry.name}`} onClick={() => setViewing(entry.name)}>
                View log
              </Button>
              {entry.state === "failed" && (
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Dismiss the failed import of ${entry.name}`}
                  disabled={dismiss.isPending}
                  onClick={() => dismiss.mutate(entry.name)}
                >
                  Dismiss
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>
      {viewing && <ImportLogDialog name={viewing} onClose={() => setViewing(null)} />}
    </>
  );
}
