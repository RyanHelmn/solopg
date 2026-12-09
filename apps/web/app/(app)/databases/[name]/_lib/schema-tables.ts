import type { SchemaTable } from "./types";

export function schemaNames(tables: SchemaTable[]) {
  return [...new Set(tables.map((table) => table.schema))];
}

export function defaultSchema(tables: SchemaTable[]) {
  return tables.some((table) => table.schema === "public") ? "public" : tables[0].schema;
}
