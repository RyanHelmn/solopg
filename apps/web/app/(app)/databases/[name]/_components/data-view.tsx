"use client";

import { QueryError } from "@/components/query-error";
import { cn } from "@/lib/utils";
import type { TableRows } from "../_hooks/use-table-rows";
import type { GridEdit } from "../_lib/grid";
import type { GridData } from "../_lib/grid-data";
import type { Sort } from "../_lib/types";
import { DataGrid } from "./data-grid";
import { RowsSkeleton } from "./rows-skeleton";

type Props = {
  query: TableRows;
  grid: GridData | null;
  edit: GridEdit | undefined;
  onFollow: (col: number, value: string) => void;
  sort: Sort | null;
  emptyMessage: string;
  onSort: (column: string) => void;
  resetKey: string;
  ariaLabel: string;
};

export function DataView({ query, grid, edit, onFollow, sort, emptyMessage, onSort, resetKey, ariaLabel }: Props) {
  if (query.isPending && !query.error) return <RowsSkeleton />;
  return (
    <>
      {query.error && (
        <div className="p-4">
          <QueryError title="Could not load rows" error={query.error} onRetry={() => query.refetch()} />
        </div>
      )}
      {grid && (
        <div className={cn("min-h-0 flex-1", query.isPlaceholderData && "opacity-60")} aria-busy={query.isPlaceholderData}>
          <DataGrid
            columns={grid.columns}
            rows={grid.rows}
            sort={sort}
            onSort={onSort}
            edit={edit}
            links={grid.references.map((reference) => reference !== null)}
            onFollow={onFollow}
            resetKey={resetKey}
            emptyMessage={emptyMessage}
            ariaLabel={ariaLabel}
          />
        </div>
      )}
    </>
  );
}
