"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useExplorerParams } from "../_hooks/use-explorer-params";
import { useDiscardGuard } from "../_hooks/use-discard-guard";
import { useHiddenColumns } from "../_hooks/use-hidden-columns";
import { useStagedChanges } from "../_hooks/use-staged-changes";
import { rowsQueryKey, useTableRows } from "../_hooks/use-table-rows";
import { tableKey, type ExplorerState } from "../_lib/explorer-url";
import { defaultSchema, schemaNames } from "../_lib/schema-tables";
import type { RowsPage, SchemaTable } from "../_lib/types";
import { DiscardChangesDialog } from "./discard-changes-dialog";
import { SchemaPicker } from "./schema-picker";
import { TableList } from "./table-list";
import { TablePane } from "./table-pane";

export function TablesWorkspace({ name, tables }: { name: string; tables: SchemaTable[] }) {
  const { params, navigate } = useExplorerParams();
  const hiddenColumns = useHiddenColumns();
  const match = tables.find((table) => tableKey(table) === params.table);
  const schema = match?.schema ?? defaultSchema(tables);
  const inSchema = tables.filter((table) => table.schema === schema);
  const selected = match ?? inSchema[0];
  const key = tableKey(selected);
  const effective: ExplorerState = match ? params : { ...params, sort: null, filters: [], offset: 0 };
  const query = useTableRows(name, selected, effective);
  const queryClient = useQueryClient();
  const scope = JSON.stringify([key, effective.sort, effective.filters, effective.limit, effective.offset]);
  const staged = useStagedChanges(name, selected, scope, () => {
    const page = queryClient.getQueryData<RowsPage>(rowsQueryKey(name, selected, effective));
    if (page?.rows.length === 0 && effective.offset > 0) {
      navigate({ ...effective, table: key, offset: Math.max(0, effective.offset - effective.limit) });
    }
  });
  const { asking, guard, confirm, cancel } = useDiscardGuard(staged.count > 0, staged.discard);
  const schemas = schemaNames(tables);
  const selectTable = (next: string) => guard(() => navigate({ table: next, sort: null, filters: [], limit: params.limit, offset: 0 }));
  return (
    <div className="flex h-full min-h-0">
      <aside className="flex w-56 shrink-0 flex-col border-r">
        {schemas.length > 1 && (
          <SchemaPicker
            schemas={schemas}
            value={schema}
            onChange={(next) => {
              const first = tables.find((table) => table.schema === next);
              if (first) selectTable(tableKey(first));
            }}
          />
        )}
        <TableList key={schema} tables={inSchema} selectedKey={key} onSelect={selectTable} />
      </aside>
      <section aria-label="Table" className="flex min-w-0 flex-1 flex-col">
        <TablePane
          key={key}
          name={name}
          table={selected}
          params={effective}
          query={query}
          staged={staged}
          hidden={hiddenColumns.hiddenFor(key)}
          guard={guard}
          onToggleColumn={(column) => hiddenColumns.toggle(key, column)}
          onChange={(patch) => navigate({ ...effective, table: key, ...patch })}
        />
      </section>
      {asking && <DiscardChangesDialog onConfirm={confirm} onCancel={cancel} />}
    </div>
  );
}
