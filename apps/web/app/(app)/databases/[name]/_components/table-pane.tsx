"use client";

import { useMemo, useState } from "react";
import type { StagedChanges } from "../_hooks/use-staged-changes";
import type { TableRows } from "../_hooks/use-table-rows";
import { downloadCsv, toCsv } from "../_lib/csv";
import { readOnlyReason } from "../_lib/editable";
import { tableKey, type ExplorerState } from "../_lib/explorer-url";
import type { Filter } from "../_lib/filters";
import { gridData } from "../_lib/grid-data";
import type { SchemaTable } from "../_lib/types";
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
  const [refreshes, setRefreshes] = useState(0);
  const reason = readOnlyReason(table);
  const page = query.data;
  const grid = useMemo(() => (page ? gridData(page, table, staged.staged, hidden) : null), [page, table, staged.staged, hidden]);
  const edit =
    reason === null && grid
      ? {
          meta: grid.meta,
          nullable: grid.nullable,
          ticked: staged.ticked,
          onCommit: (row: number, col: number, value: string | null) => staged.commit(grid.meta[row].id, grid.indexes[col], value),
          onTick: staged.tick,
          onTickAll: staged.tickAll,
        }
      : undefined;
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
            {reason === null && <AddRecordButton onAdd={staged.addRow} />}
            {reason === null && staged.ticked.length > 0 && <DeleteRowsButton count={staged.ticked.length} onDelete={staged.deleteTicked} />}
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
                onLimit={(limit) => guard(() => onChange({ limit, offset: 0 }))}
                onOffset={(offset) => guard(() => onChange({ offset }))}
              />
            )}
            <SavesPopover name={name} guard={guard} />
            <RefreshButton
              refreshing={query.isFetching}
              onRefresh={() =>
                guard(() => {
                  setRefreshes((count) => count + 1);
                  void query.refetch();
                })
              }
            />
            <ExportButton
              disabled={!page || page.rows.length === 0}
              onExport={() => page && downloadCsv(`${table.name}.csv`, toCsv(page.columns, page.rows))}
            />
          </>
        }
        saveError={staged.error}
        onRetrySave={staged.save}
        filters={params.filters}
        onRemoveFilter={(index) => changeFilters(params.filters.filter((_, i) => i !== index))}
      />
      <DataView
        query={query}
        grid={grid}
        edit={edit}
        sort={params.sort}
        filtered={params.filters.length > 0}
        onSort={onSort}
        resetKey={JSON.stringify([tableKey(table), params.sort, params.filters, params.limit, params.offset, refreshes])}
        ariaLabel={`Rows of ${table.schema}.${table.name}`}
      />
    </>
  );
}
