"use client";

import { useCallback } from "react";
import { QueryError } from "@/components/query-error";
import { cn } from "@/lib/utils";
import type { TableRows } from "../_hooks/use-table-rows";
import { rowsStatus } from "../_lib/format";
import type { SchemaTable, Sort } from "../_lib/types";
import { DataGrid } from "./data-grid";
import { RowsSkeleton } from "./rows-skeleton";

type Props = { table: SchemaTable; sort: Sort | null; filtered: boolean; onSort: (column: string) => void; state: TableRows; resetKey: string };

export function DataView({ table, sort, filtered, onSort, state, resetKey }: Props) {
  const { query, columns, rows } = state;
  const { hasNextPage, isFetching, isError, fetchNextPage } = query;
  const loadMore = useCallback(() => {
    if (hasNextPage && !isFetching && !isError) void fetchNextPage();
  }, [hasNextPage, isFetching, isError, fetchNextPage]);

  if (query.isPending && !query.error) return <RowsSkeleton />;
  return (
    <>
      {query.error && (
        <div className="p-4">
          <QueryError title="Could not load rows" error={query.error} onRetry={() => query.refetch()} />
        </div>
      )}
      {query.data && (
        <>
          <div className={cn("min-h-0 flex-1", query.isPlaceholderData && "opacity-60")} aria-busy={query.isPlaceholderData}>
            <DataGrid
              columns={columns}
              rows={rows}
              sort={sort}
              onSort={onSort}
              onEndReached={loadMore}
              loadingMore={query.isFetchingNextPage}
              hasMore={query.hasNextPage}
              resetKey={resetKey}
              emptyMessage={filtered ? "No rows match these filters." : "This table has no rows."}
              ariaLabel={`Rows of ${table.schema}.${table.name}`}
            />
          </div>
          <p role="status" className="border-t px-4 py-1.5 text-xs text-muted-foreground">
            {rowsStatus({ loaded: rows.length, hasMore: query.hasNextPage, estimate: filtered ? null : table.estimatedRows })}
          </p>
        </>
      )}
    </>
  );
}
