"use client";

import { LoaderCircleIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCheckUpdate, useUpdate } from "../../_hooks/use-update";

export function UpdateCheck() {
  const { data } = useUpdate(false);
  const check = useCheckUpdate();
  return (
    <section aria-labelledby="settings-updates">
      <h2 id="settings-updates" className="mb-3 text-sm font-medium text-muted-foreground">
        Updates
      </h2>
      <div className="grid gap-2 rounded-lg border bg-card px-5 py-5 sm:grid-cols-[14rem_1fr] sm:gap-6">
        <p className="text-sm font-medium">Installed version</p>
        <div className="grid gap-2">
          <p className="font-mono text-sm break-all">{data ? data.installed || "Unknown" : "…"}</p>
          <p aria-live="polite" className="text-sm text-muted-foreground">
            {check.error ? (
              <span className="text-destructive">{check.error.message}</span>
            ) : !check.data ? (
              "Solopg looks on GitHub for a new release once an hour."
            ) : check.data.available ? (
              `Solopg ${check.data.latest} is available. Use Update now in the sidebar.`
            ) : check.data.latest ? (
              "This is the latest release."
            ) : (
              "No release was found on GitHub."
            )}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="justify-self-start"
            disabled={check.isPending}
            onClick={() => check.mutate()}
          >
            {check.isPending && <LoaderCircleIcon className="animate-spin" aria-hidden />}
            Check for updates
          </Button>
        </div>
      </div>
    </section>
  );
}
