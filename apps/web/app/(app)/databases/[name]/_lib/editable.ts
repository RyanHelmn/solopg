import type { SchemaColumn, SchemaTable } from "./types";

export function readOnlyReason(table: SchemaTable) {
  if (table.kind !== "table" && table.kind !== "partitioned table") return `Read-only: this is a ${table.kind}`;
  if (!table.columns.some((column) => column.primaryKey)) return "Read-only: this table has no primary key";
  return null;
}

export function columnReadOnly(column: SchemaColumn) {
  return column.generated || column.identity === "always" || (column.primaryKey && (column.default !== null || column.identity !== null));
}
