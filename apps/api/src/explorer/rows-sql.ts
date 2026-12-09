import { BadRequestException } from "@nestjs/common";
import pg from "pg";

export const FILTER_OPS = ["eq", "neq", "gt", "gte", "lt", "lte", "contains", "starts", "null", "notnull"] as const;
export type FilterOp = (typeof FILTER_OPS)[number];

export interface RowFilter {
  column: string;
  op: FilterOp;
  value?: string;
}

export interface RowsQuery {
  schema: string;
  table: string;
  sort?: string;
  dir: "asc" | "desc";
  filters: RowFilter[];
  primaryKey: string[];
  limit: number;
  offset: number;
}

const COMPARISONS: Partial<Record<FilterOp, string>> = {
  eq: "=",
  neq: "<>",
  gt: ">",
  gte: ">=",
  lt: "<",
  lte: "<=",
};

export const MAX_FILTERS = 20;

export function parseFilters(raw: string | undefined): RowFilter[] {
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new BadRequestException("filters must be URL-encoded JSON");
  }
  if (!Array.isArray(parsed) || parsed.length > MAX_FILTERS) {
    throw new BadRequestException(`filters must be an array of at most ${MAX_FILTERS} entries`);
  }
  return parsed.map((entry: unknown) => {
    const { column, op, value } = (entry ?? {}) as Record<string, unknown>;
    if (typeof column !== "string" || !FILTER_OPS.includes(op as FilterOp)) {
      throw new BadRequestException(`each filter needs a column and an op of ${FILTER_OPS.join(", ")}`);
    }
    const needsValue = op !== "null" && op !== "notnull";
    if (needsValue && typeof value !== "string") {
      throw new BadRequestException(`the ${String(op)} filter on ${column} needs a value`);
    }
    return { column, op: op as FilterOp, ...(needsValue ? { value: value as string } : {}) };
  });
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

export function buildRowsSql(query: RowsQuery): { text: string; values: (string | number)[] } {
  const values: (string | number)[] = [];
  const conditions = query.filters.map(({ column, op, value }) => {
    const col = pg.escapeIdentifier(column);
    if (op === "null") return `${col} is null`;
    if (op === "notnull") return `${col} is not null`;
    if (op === "contains") values.push(`%${escapeLike(value ?? "")}%`);
    else if (op === "starts") values.push(`${escapeLike(value ?? "")}%`);
    else values.push(value ?? "");
    const placeholder = `$${values.length}`;
    if (op === "contains" || op === "starts") return `${col}::text ilike ${placeholder}`;
    return `${col} ${COMPARISONS[op]} ${placeholder}`;
  });
  values.push(query.limit + 1, query.offset);
  const parts = [`select * from ${pg.escapeIdentifier(query.schema)}.${pg.escapeIdentifier(query.table)}`];
  if (conditions.length) parts.push(`where ${conditions.join(" and ")}`);
  const ordering = query.primaryKey.filter((column) => column !== query.sort).map((column) => `${pg.escapeIdentifier(column)} asc`);
  if (query.sort) ordering.unshift(`${pg.escapeIdentifier(query.sort)} ${query.dir === "desc" ? "desc" : "asc"}`);
  if (ordering.length) parts.push(`order by ${ordering.join(", ")}`);
  parts.push(`limit $${values.length - 1} offset $${values.length}`);
  return { text: parts.join(" "), values };
}
