"use client";

import { QueryError } from "@/components/query-error";
import { useSchema } from "../_hooks/use-schema";
import { EmptyTables } from "./empty-tables";
import { TablesSkeleton } from "./tables-skeleton";
import { TablesWorkspace } from "./tables-workspace";

export function TablesView({ name }: { name: string }) {
  const { data, error, isPending, refetch } = useSchema(name);
  if (error) {
    return (
      <div className="p-4">
        <QueryError title="Could not load the tables" error={error} onRetry={() => refetch()} />
      </div>
    );
  }
  if (isPending) return <TablesSkeleton />;
  if (data.tables.length === 0) return <EmptyTables name={name} />;
  return <TablesWorkspace name={name} tables={data.tables} />;
}
