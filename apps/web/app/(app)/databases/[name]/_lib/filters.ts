import { z } from "zod";

export const FILTER_OPS = ["eq", "neq", "gt", "gte", "lt", "lte", "contains", "starts", "null", "notnull"] as const;

export type FilterOp = (typeof FILTER_OPS)[number];

export const FILTER_LABELS: Record<FilterOp, string> = {
  eq: "equals",
  neq: "does not equal",
  gt: "greater than",
  gte: "at least",
  lt: "less than",
  lte: "at most",
  contains: "contains",
  starts: "starts with",
  null: "is null",
  notnull: "is not null",
};

const filtersSchema = z.array(z.object({ column: z.string().min(1), op: z.enum(FILTER_OPS), value: z.string().optional() }));

export type Filter = z.infer<typeof filtersSchema>[number];

export function needsValue(op: FilterOp) {
  return op !== "null" && op !== "notnull";
}

export function parseFilters(raw: string | null): Filter[] {
  if (!raw) return [];
  try {
    const parsed = filtersSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

export function describeFilter({ column, op, value }: Filter) {
  return needsValue(op) ? `${column} ${FILTER_LABELS[op]} ${value ?? ""}` : `${column} ${FILTER_LABELS[op]}`;
}
