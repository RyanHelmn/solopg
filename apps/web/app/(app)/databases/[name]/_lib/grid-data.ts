import { existingRowId, newRowId, type Staged } from "./staged";
import type { Cell, Column, RowsPage, SchemaTable } from "./types";

export type RowMeta = { id: string; kind: "existing" | "new" | "deleted"; dirty: boolean[] };

export type GridData = { columns: Column[]; rows: Cell[][]; meta: RowMeta[]; nullable: boolean[]; indexes: number[] };

export function gridData(page: RowsPage, table: SchemaTable, staged: Staged, hidden: string[]): GridData {
  const deleted = new Set(staged.deleted);
  const all = page.columns.map((_, col) => col);
  const created = staged.inserts.map((row) => ({
    cells: all.map((col) => row.values[col] ?? null),
    meta: { id: newRowId(row.id), kind: "new" as const, dirty: all.map((col) => col in row.values) },
  }));
  const existing = page.rows.map((row, index) => ({
    cells: row.map((value, col) => (col in (staged.edits[index] ?? {}) ? staged.edits[index][col] : value)),
    meta: {
      id: existingRowId(index),
      kind: deleted.has(index) ? ("deleted" as const) : ("existing" as const),
      dirty: all.map((col) => col in (staged.edits[index] ?? {})),
    },
  }));
  const indexes = all.filter((col) => !hidden.includes(page.columns[col].name));
  const combined = [...created, ...existing];
  return {
    columns: indexes.map((col) => page.columns[col]),
    rows: combined.map((row) => indexes.map((col) => row.cells[col])),
    meta: combined.map(({ meta }) => ({ ...meta, dirty: indexes.map((col) => meta.dirty[col]) })),
    nullable: indexes.map((col) => table.columns.find((column) => column.name === page.columns[col].name)?.nullable ?? false),
    indexes,
  };
}
