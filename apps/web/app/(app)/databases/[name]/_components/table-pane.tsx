"use client";

import { useState } from "react";
import { useExplorerParams } from "../_hooks/use-explorer-params";
import { useTableRows } from "../_hooks/use-table-rows";
import { downloadCsv, toCsv } from "../_lib/csv";
import { tableKey, type ExplorerState } from "../_lib/explorer-url";
import type { SchemaTable } from "../_lib/types";
import { ColumnsView } from "./columns-view";
import { DataView } from "./data-view";
import { ExplorerToolbar } from "./explorer-toolbar";

export function TablePane({ name, table, params }: { name: string; table: SchemaTable; params: ExplorerState }) {
  const { navigate } = useExplorerParams();
  const [refreshes, setRefreshes] = useState(0);
  const state = useTableRows(name, table, params.sort, params.filters, params.view === "data");
  const update = (patch: Partial<ExplorerState>) => navigate({ ...params, table: tableKey(table), ...patch });
  const onSort = (column: string) => {
    const { sort } = params;
    if (sort?.column !== column) return update({ sort: { column, dir: "asc" } });
    update({ sort: sort.dir === "asc" ? { column, dir: "desc" } : null });
  };
  return (
    <>
      <ExplorerToolbar
        table={table}
        view={params.view}
        onViewChange={(view) => update({ view })}
        filters={params.filters}
        onFiltersChange={(filters) => update({ filters })}
        refreshing={state.query.isFetching}
        onRefresh={() => {
          setRefreshes((count) => count + 1);
          void state.query.refetch();
        }}
        canExport={state.rows.length > 0}
        onExport={() => downloadCsv(`${table.name}.csv`, toCsv(state.columns, state.rows))}
      />
      {params.view === "columns" ? (
        <ColumnsView columns={table.columns} />
      ) : (
        <DataView table={table} sort={params.sort} filtered={params.filters.length > 0} onSort={onSort}
          state={state}
          resetKey={JSON.stringify([tableKey(table), params.sort, params.filters, refreshes])}
        />
      )}
    </>
  );
}
