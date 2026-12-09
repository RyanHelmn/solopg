"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import type { StagedChanges } from "../_hooks/use-staged-changes";
import type { TableRows } from "../_hooks/use-table-rows";
import { downloadCsv, toCsv } from "../_lib/csv";
import { readOnlyReason } from "../_lib/editable";
import { tableKey, type ExplorerState } from "../_lib/explorer-url";
import type { Filter } from "../_lib/filters";
import { gridData } from "../_lib/grid-data";
import type { Cell, SchemaTable } from "../_lib/types";
import { AddFilter } from "./add-filter";
import { AddRecordButton } from "./add-record-button";
import { ChangesBar } from "./changes-bar";
import { ColumnsMenu } from "./columns-menu";
import { DataView } from "./data-view";
import { DeleteRowsButton } from "./delete-rows-button";
import { ExplorerToolbar } from "./explorer-toolbar";
import { ExportButton } from "./export-button";
import { PagingControls } from "./paging-controls";
import { SavesPopover } from "./saves-popover";
import { RefreshButton } from "./refresh-button";

type Props = {
  name: string;
  table: SchemaTable;
  params: ExplorerState;
  query: TableRows;
  staged: StagedChanges;
  hidden: string[];
  guard: (action: () => void) => void;
  onToggleColumn: (column: string) => void;
  onChange: (patch: Partial<ExplorerState>) => void;
};

export function TablePane({ name, table, params, query, staged, hidden, guard, onToggleColumn, onChange }: Props) {
  const queryClient = useQueryClient();
  const [refreshes, setRefreshes] = useState(0);
  const reason = readOnlyReason(table);
  const page = query.data;
  const grid = useMemo(() => (page ? gridData(page, table, staged.staged, hidden) : null), [page, table, staged.staged, hidden]);
  const locked = query.isPlaceholderData || staged.saving;
  const edit =
    reason === null && grid
      ? {
          locked,
          meta: grid.meta,
          nullable: grid.nullable,
          readOnly: grid.readOnly,
          options: grid.options,
          ticked: staged.ticked,
          onCommit: (row: number, col: number, value: Cell) =>
            staged.commit(grid.meta[row].id, grid.keys[row], grid.columns[col].name, value, grid.originals[row][col]),
          onTick: staged.tick,
          onTickAll: (checked: boolean) =>
            staged.setTicked(checked ? grid.meta.filter((meta) => meta.kind !== "deleted").map((meta) => meta.id) : []),
        }
      : undefined;
  const emptyMessage =
    params.filters.length > 0 ? "No rows match these filters." : params.offset > 0 ? "No rows on this page." : "This table has no rows.";
  const changeFilters = (filters: Filter[]) => guard(() => onChange({ filters, offset: 0 }));
  const onSort = (column: string) =>
    guard(() => {
      const { sort } = params;
      if (sort?.column !== column) return onChange({ sort: { column, dir: "asc" }, offset: 0 });
      onChange({ sort: sort.dir === "asc" ? { column, dir: "desc" } : null, offset: 0 });
    });
  return (
    <>
      <ExplorerToolbar
        title={`${table.schema}.${table.name}`}
        left={
          <>
            <AddFilter columns={table.columns} count={params.filters.length} onAdd={(filter) => changeFilters([...params.filters, filter])} />
            <ColumnsMenu columns={table.columns} hidden={hidden} onToggle={onToggleColumn} />
            {reason === null && <AddRecordButton disabled={locked} onAdd={staged.addRow} />}
            {reason === null && staged.ticked.length > 0 && <DeleteRowsButton count={staged.ticked.length} disabled={locked} onDelete={staged.deleteTicked} />}
          </>
        }
        notice={reason}
        right={
          <>
            {staged.count > 0 ? (
              <ChangesBar count={staged.count} saving={staged.saving} onDiscard={staged.discard} onSave={staged.save} />
            ) : (
              <PagingControls
                page={page}
                offset={params.offset}
                limit={params.limit}
                estimate={params.filters.length > 0 ? null : table.estimatedRows}
                busy={query.isPlaceholderData}
                onLimit={(limit) => onChange({ limit, offset: 0 })}
                onOffset={(offset) => onChange({ offset })}
              />
            )}
            <SavesPopover name={name} guard={guard} />
            <RefreshButton
              refreshing={query.isFetching}
              onRefresh={() =>
                guard(() => {
                  setRefreshes((count) => count + 1);
                  void query.refetch();
                  void queryClient.invalidateQueries({ queryKey: ["explorer", name, "schema"] });
                })
              }
            />
            <ExportButton
              disabled={!page || page.rows.length === 0}
              onExport={() => {
                if (!page) return;
                downloadCsv(`${table.name}.csv`, toCsv(page.columns, page.rows));
                toast.success(`Exported ${page.rows.length} ${page.rows.length === 1 ? "row" : "rows"} to ${table.name}.csv`);
              }}
            />
          </>
        }
        saveError={staged.error}
        filters={params.filters}
        onRemoveFilter={(index) => changeFilters(params.filters.filter((_, i) => i !== index))}
      />
      <DataView
        query={query}
        grid={grid}
        edit={edit}
        onFollow={(col, value) => {
          const reference = grid?.references[col];
          if (!reference) return;
          guard(() =>
            onChange({
              table: `${reference.schema}.${reference.table}`,
              sort: null,
              filters: [{ column: reference.column, op: "eq", value }],
              offset: 0,
            }),
          );
        }}
        sort={params.sort}
        emptyMessage={emptyMessage}
        onSort={onSort}
        resetKey={JSON.stringify([tableKey(table), params.sort, params.filters, params.limit, params.offset, refreshes])}
        ariaLabel={`Rows of ${table.schema}.${table.name}`}
      />
    </>
  );
}
