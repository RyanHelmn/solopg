"use client";

import { useConnectionUrls } from "../_hooks/use-connection-urls";
import { ConnectionStrings } from "./connection-strings";

export function RestoredCopy({ name, parent, exposed }: { name: string; parent: string; exposed: boolean }) {
  const { data, error, isPending } = useConnectionUrls(name);
  return (
    <>
      <p>
        <strong className="font-medium">{name}</strong> is ready, with its own user and password. Delete it when you are done; it has to go before {parent} can be restored to another time.
      </p>
      {isPending && <p className="text-muted-foreground">Loading…</p>}
      {error && <p className="whitespace-pre-wrap text-destructive">{error.message}</p>}
      {data && <ConnectionStrings urls={data} exposed={exposed} />}
    </>
  );
}
