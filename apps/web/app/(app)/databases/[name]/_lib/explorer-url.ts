import type { Filter } from "./filters";
import type { SchemaTable, Sort } from "./types";

export type TableView = "data" | "columns";

export type ExplorerState = { table: string | null; view: TableView; sort: Sort | null; filters: Filter[] };

export function tableKey(table: SchemaTable) {
  return `${table.schema}.${table.name}`;
}

export function toSearch({ table, view, sort, filters }: ExplorerState) {
  const params = new URLSearchParams();
  if (table) params.set("table", table);
  if (view === "columns") params.set("view", "columns");
  if (sort) {
    params.set("sort", sort.column);
    params.set("dir", sort.dir);
  }
  if (filters.length > 0) params.set("filters", JSON.stringify(filters));
  const search = params.toString();
  return search ? `?${search}` : "";
}
