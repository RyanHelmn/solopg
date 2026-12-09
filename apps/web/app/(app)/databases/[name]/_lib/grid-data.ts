import { columnReadOnly } from "./editable";
import { dict, keyColumns, keyOf, newRowId, rowId, type Key, type Staged } from "./staged";
import { columnOptions, type Option } from "./column-types";
import type { Cell, Column, Reference, RowsPage, SchemaTable } from "./types";

export type RowMeta = { id: string; kind: "existing" | "new" | "deleted"; dirty: boolean[] };

export type GridData = {
  columns: Column[];
  rows: Cell[][];
  meta: RowMeta[];
  keys: (Key | null)[];
  originals: Cell[][];
  nullable: boolean[];
  readOnly: boolean[];
  options: (Option[] | null)[];
  references: (Reference | null)[];
};

export function gridData(page: RowsPage, table: SchemaTable, staged: Staged, hidden: string[]): GridData {
  const names = keyColumns(table);
  const columnNames = page.columns.map((column) => column.name);
  const shown = columnNames.map((_, col) => col).filter((col) => !hidden.includes(columnNames[col]));
  const created = staged.inserts.map((row) => ({
    cells: columnNames.map((name) => (Object.hasOwn(row.values, name) ? row.values[name] : null)),
    meta: { id: newRowId(row.id), kind: "new" as const, dirty: columnNames.map((name) => Object.hasOwn(row.values, name)) },
    key: null,
    original: [] as Cell[],
  }));
  const existing = page.rows.map((row) => {
    const key = keyOf(names, page.columns, row);
    const id = rowId(names, key);
    const set = staged.edits[id]?.set ?? dict();
    return {
      cells: row.map((value, col) => (Object.hasOwn(set, columnNames[col]) ? set[columnNames[col]] : value)),
      meta: {
        id,
        kind: id in staged.deleted ? ("deleted" as const) : ("existing" as const),
        dirty: columnNames.map((name) => Object.hasOwn(set, name)),
      },
      key,
      original: row,
    };
  });
  const combined = [...created, ...existing];
  const schemaColumns = shown.map((col) => table.columns.find((column) => column.name === columnNames[col]));
  const readOnly = schemaColumns.map((column) => (column ? columnReadOnly(column) : false));
  return {
    columns: shown.map((col) => page.columns[col]),
    rows: combined.map((row) => shown.map((col) => row.cells[col])),
    meta: combined.map(({ meta }) => ({ ...meta, dirty: shown.map((col) => meta.dirty[col]) })),
    keys: combined.map((row) => row.key),
    originals: combined.map((row) => shown.map((col) => row.original[col] ?? null)),
    nullable: schemaColumns.map((column) => column?.nullable ?? false),
    readOnly,
    options: schemaColumns.map((column) => (column ? columnOptions(column) : null)),
    references: schemaColumns.map((column) => column?.references ?? null),
  };
}
