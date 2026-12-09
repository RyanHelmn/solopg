import { useInfiniteQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { api } from "@/lib/api";
import type { Filter } from "../_lib/filters";
import type { RowsPage, SchemaTable, Sort } from "../_lib/types";

const PAGE_SIZE = 100;

function rowsPath(name: string, table: SchemaTable, sort: Sort | null, filters: Filter[], offset: number) {
  const params = new URLSearchParams({
    schema: table.schema,
    table: table.name,
    limit: String(PAGE_SIZE),
    offset: String(offset),
  });
  if (sort) {
    params.set("sort", sort.column);
    params.set("dir", sort.dir);
  }
  if (filters.length > 0) params.set("filters", JSON.stringify(filters));
  return `/databases/${encodeURIComponent(name)}/explorer/rows?${params}`;
}

export function useTableRows(name: string, table: SchemaTable, sort: Sort | null, filters: Filter[], enabled: boolean) {
  const query = useInfiniteQuery({
    queryKey: ["explorer", name, "rows", table.schema, table.name, sort, filters],
    queryFn: ({ pageParam }) => api<RowsPage>(rowsPath(name, table, sort, filters, pageParam)),
    enabled,
    initialPageParam: 0,
    getNextPageParam: (last, pages) => (last.hasMore ? pages.length * PAGE_SIZE : undefined),
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[3] === table.schema && previousQuery.queryKey[4] === table.name ? previous : undefined,
  });
  const rows = useMemo(() => query.data?.pages.flatMap((page) => page.rows) ?? [], [query.data]);
  const columns = query.data?.pages[0]?.columns ?? [];
  return { query, columns, rows };
}

export type TableRows = ReturnType<typeof useTableRows>;
