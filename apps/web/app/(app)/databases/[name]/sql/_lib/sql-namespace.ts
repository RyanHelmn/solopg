import type { SQLNamespace } from "@codemirror/lang-sql";
import type { Schema } from "../../_lib/types";

export function sqlNamespace(schema: Schema): SQLNamespace {
  const namespace: Record<string, Record<string, SQLNamespace>> = {};
  for (const table of schema.tables) {
    const tables = (namespace[table.schema] ??= {});
    tables[table.name] = {
      self: { label: table.name, type: "class", detail: table.kind },
      children: table.columns.map((column) => ({ label: column.name, type: "property", detail: column.type })),
    };
  }
  return namespace;
}
