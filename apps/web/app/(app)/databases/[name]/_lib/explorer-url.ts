import type { Filter } from "./filters";
import type { SchemaTable, Sort } from "./types";

export const PAGE_SIZES = [50, 100, 500] as const;
export const DEFAULT_LIMIT = 50;

export type ExplorerState = { table: string | null; sort: Sort | null; filters: Filter[]; limit: number; offset: number };

export function tableKey(table: SchemaTable) {
  return `${table.schema}.${table.name}`;
}

export function parseLimit(raw: string | null) {
  const limit = Number(raw);
  return PAGE_SIZES.find((size) => size === limit) ?? DEFAULT_LIMIT;
}

export function parseOffset(raw: string | null) {
  const offset = Number(raw);
  return Number.isInteger(offset) && offset > 0 ? offset : 0;
}

export function toSearch({ table, sort, filters, limit, offset }: ExplorerState) {
  const params = new URLSearchParams();
  if (table) params.set("table", table);
  if (sort) {
    params.set("sort", sort.column);
    params.set("dir", sort.dir);
  }
  if (filters.length > 0) params.set("filters", JSON.stringify(filters));
  if (limit !== DEFAULT_LIMIT) params.set("limit", String(limit));
  if (offset > 0) params.set("offset", String(offset));
  const search = params.toString();
  return search ? `?${search}` : "";
}
