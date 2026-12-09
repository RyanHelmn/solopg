"use client";

import { useConnectionUrls } from "../_hooks/use-connection-urls";
import { ConnectionStrings } from "./connection-strings";

export function RestoredCopy({ name, exposed }: { name: string; exposed: boolean }) {
  const { data, error, isPending } = useConnectionUrls(name);
  return (
    <>
      {isPending && <p className="text-muted-foreground">Loading…</p>}
      {error && <p className="whitespace-pre-wrap text-destructive">{error.message}</p>}
      {data && <ConnectionStrings urls={data} exposed={exposed} />}
    </>
  );
}
