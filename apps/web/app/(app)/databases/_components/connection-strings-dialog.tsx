"use client";

import { useConnectionUrls } from "../_hooks/use-connection-urls";
import { ConnectionStrings } from "./connection-strings";
import { UrlsDialog } from "./urls-dialog";

export function ConnectionStringsDialog({ name, exposed, onClose }: { name: string; exposed: boolean; onClose: () => void }) {
  const { data, error, isPending } = useConnectionUrls(name);
  return (
    <UrlsDialog title={`Connection strings for ${name}`} description="They contain the database password." onClose={onClose}>
      <div aria-live="polite">
        {isPending && <p className="text-sm text-muted-foreground">Loading…</p>}
        {error && <p className="text-sm whitespace-pre-wrap text-destructive">{error.message}</p>}
      </div>
      {data && <ConnectionStrings urls={data} exposed={exposed} />}
    </UrlsDialog>
  );
}
