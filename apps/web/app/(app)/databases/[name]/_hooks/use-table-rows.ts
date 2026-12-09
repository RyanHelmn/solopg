import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Filter } from "../_lib/filters";
import type { RowsPage, SchemaTable, Sort } from "../_lib/types";

type Request = { sort: Sort | null; filters: Filter[]; limit: number; offset: number };

function rowsPath(name: string, table: SchemaTable, { sort, filters, limit, offset }: Request) {
  const params = new URLSearchParams({
    schema: table.schema,
    table: table.name,
    limit: String(limit),
    offset: String(offset),
  });
  if (sort) {
    params.set("sort", sort.column);
    params.set("dir", sort.dir);
  }
  if (filters.length > 0) params.set("filters", JSON.stringify(filters));
  return `/databases/${encodeURIComponent(name)}/explorer/rows?${params}`;
}

export function rowsQueryKey(name: string, table: SchemaTable, request: Request) {
  return ["explorer", name, "rows", table.schema, table.name, request.sort, request.filters, request.limit, request.offset];
}

export function useTableRows(name: string, table: SchemaTable, request: Request) {
  return useQuery({
    queryKey: rowsQueryKey(name, table, request),
    queryFn: () => api<RowsPage>(rowsPath(name, table, request)),
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[3] === table.schema && previousQuery.queryKey[4] === table.name ? previous : undefined,
  });
}

export type TableRows = ReturnType<typeof useTableRows>;
