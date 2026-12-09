import type { SchemaTable } from "./types";

export function readOnlyReason(table: SchemaTable) {
  if (table.kind !== "table" && table.kind !== "partitioned table") return `Read-only: this is a ${table.kind}`;
  if (!table.columns.some((column) => column.primaryKey)) return "Read-only: this table has no primary key";
  return null;
}
