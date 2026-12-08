"use client";

import { LoaderCircleIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useStartUpdate, useUpdate } from "../_hooks/use-update";

export function UpdateNotice() {
  const [started, setStarted] = useState(false);
  const { data, error } = useUpdate(started);
  const start = useStartUpdate();
  const done = started && !!data && !data.updating && !data.available;

  useEffect(() => {
    if (done) window.location.reload();
  }, [done]);

  if (!data || (!data.available && !data.updating)) return null;
  const updating = data.updating || (started && !!error);
  return (
    <div className="grid gap-2 rounded-md border px-3 py-3 text-sm" aria-live="polite">
      {updating ? (
        <p className="flex items-center gap-2">
          <LoaderCircleIcon className="size-4 shrink-0 animate-spin" aria-hidden />
          Updating to {data.latest}. This takes a few minutes and the dashboard restarts.
        </p>
      ) : (
        <>
          <p>
            {started ? (
              <>
                The update did not finish. Run <code className="font-mono">solopg update</code> on the server to see why.
              </>
            ) : (
              `Solopg ${data.latest} is available.`
            )}
          </p>
          {start.error && <p className="text-destructive">{start.error.message}</p>}
          <Button size="sm" disabled={start.isPending} onClick={() => start.mutate(undefined, { onSuccess: () => setStarted(true) })}>
            {started ? "Try again" : "Update now"}
          </Button>
        </>
      )}
    </div>
  );
}
