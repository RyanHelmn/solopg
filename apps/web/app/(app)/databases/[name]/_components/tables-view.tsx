"use client";

import { QueryError } from "@/components/query-error";
import { useExplorerParams } from "../_hooks/use-explorer-params";
import { useSchema } from "../_hooks/use-schema";
import { tableKey } from "../_lib/explorer-url";
import { EmptyTables } from "./empty-tables";
import { TableList } from "./table-list";
import { TablePane } from "./table-pane";
import { TablesSkeleton } from "./tables-skeleton";

export function TablesView({ name }: { name: string }) {
  const { data, error, isPending, refetch } = useSchema(name);
  const { params, navigate } = useExplorerParams();
  if (error) {
    return (
      <div className="p-4">
        <QueryError title="Could not load the tables" error={error} onRetry={() => refetch()} />
      </div>
    );
  }
  if (isPending) return <TablesSkeleton />;
  if (data.tables.length === 0) return <EmptyTables name={name} />;
  const selected = data.tables.find((table) => tableKey(table) === params.table) ?? data.tables[0];
  return (
    <div className="flex h-full min-h-0">
      <aside className="w-64 shrink-0 border-r">
        <TableList
          tables={data.tables}
          selectedKey={tableKey(selected)}
          onSelect={(key) => navigate({ table: key, view: params.view, sort: null, filters: [] })}
        />
      </aside>
      <section aria-label="Table" className="flex min-w-0 flex-1 flex-col">
        <TablePane key={tableKey(selected)} name={name} table={selected} />
      </section>
    </div>
  );
}
