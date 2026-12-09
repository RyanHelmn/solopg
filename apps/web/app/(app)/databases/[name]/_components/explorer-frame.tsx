"use client";

import type { ReactNode } from "react";
import { QueryError } from "@/components/query-error";
import { Skeleton } from "@/components/ui/skeleton";
import { useDatabases } from "../../_hooks/use-databases";
import { DatabaseNotFound } from "./database-not-found";
import { ExplorerHeader } from "./explorer-header";

export function ExplorerFrame({ name, children }: { name: string; children: ReactNode }) {
  const { data, error, isPending, refetch } = useDatabases();
  const registered = data?.filter((database) => database.registered) ?? [];
  const current = registered.find((database) => database.name === name);
  return (
    <div className="flex h-screen min-w-0 flex-col">
      {current ? (
        <ExplorerHeader current={current} databases={registered} />
      ) : (
        <div className="flex h-12 shrink-0 items-center border-b px-4">{isPending && <Skeleton className="h-5 w-48" />}</div>
      )}
      <div className="min-h-0 flex-1">
        {error ? (
          <div className="p-4">
            <QueryError title="Could not load the databases" error={error} onRetry={() => refetch()} />
          </div>
        ) : isPending ? null : current ? (
          children
        ) : (
          <DatabaseNotFound name={name} />
        )}
      </div>
    </div>
  );
}
