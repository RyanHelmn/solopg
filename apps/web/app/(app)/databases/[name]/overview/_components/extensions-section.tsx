"use client";

import { QueryError } from "@/components/query-error";
import { useExtensions } from "../_hooks/use-extensions";
import { ExtensionsList } from "./extensions-list";
import { OverviewSkeleton } from "./overview-skeleton";

export function ExtensionsSection({ name }: { name: string }) {
  const { data, error, isPending, refetch } = useExtensions(name);
  return (
    <section aria-labelledby="extensions" className="grid gap-3">
      <h2 id="extensions" className="text-sm font-semibold">
        Extensions
      </h2>
      {error ? (
        <QueryError title="Could not load the extensions" error={error} onRetry={() => refetch()} />
      ) : isPending ? (
        <OverviewSkeleton />
      ) : (
        <ExtensionsList database={name} extensions={data} />
      )}
    </section>
  );
}
