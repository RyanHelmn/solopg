import type { Cell, RowsPage, SchemaTable } from "./types";

export type NewRow = { id: number; values: Record<number, Cell> };

export type Staged = {
  nextId: number;
  edits: Record<number, Record<number, Cell>>;
  inserts: NewRow[];
  deleted: number[];
};

export type ChangesBody = {
  schema: string;
  table: string;
  updates: { key: Record<string, Cell>; set: Record<string, Cell> }[];
  inserts: Record<string, Cell>[];
  deletes: { key: Record<string, Cell> }[];
};

export type SaveResult = { updated: number; inserted: number; deleted: number; undo: ChangesBody };

export const MAX_CHANGES = 500;

export const emptyStaged: Staged = { nextId: 0, edits: {}, inserts: [], deleted: [] };

export const existingRowId = (index: number) => `r${index}`;
export const newRowId = (id: number) => `n${id}`;

export function editCell(staged: Staged, row: number, col: number, value: Cell, original: Cell): Staged {
  const rowEdits = { ...staged.edits[row] };
  if (value === original) delete rowEdits[col];
  else rowEdits[col] = value;
  const edits = { ...staged.edits };
  if (Object.keys(rowEdits).length === 0) delete edits[row];
  else edits[row] = rowEdits;
  return { ...staged, edits };
}

export function editNewCell(staged: Staged, id: number, col: number, value: Cell): Staged {
  return {
    ...staged,
    inserts: staged.inserts.map((row) => (row.id === id ? { ...row, values: { ...row.values, [col]: value } } : row)),
  };
}

export function addNewRow(staged: Staged): Staged {
  return { ...staged, nextId: staged.nextId + 1, inserts: [{ id: staged.nextId, values: {} }, ...staged.inserts] };
}

export function deleteRows(staged: Staged, ids: string[]): Staged {
  const newIds = new Set(ids.filter((id) => id.startsWith("n")).map((id) => Number(id.slice(1))));
  const existing = ids.filter((id) => id.startsWith("r")).map((id) => Number(id.slice(1)));
  return {
    ...staged,
    inserts: staged.inserts.filter((row) => !newIds.has(row.id)),
    deleted: [...new Set([...staged.deleted, ...existing])],
  };
}

export function selectableIds(page: RowsPage, staged: Staged) {
  const deleted = new Set(staged.deleted);
  return [
    ...staged.inserts.map((row) => newRowId(row.id)),
    ...page.rows.flatMap((_, index) => (deleted.has(index) ? [] : [existingRowId(index)])),
  ];
}

export function countChanges(staged: Staged) {
  const deleted = new Set(staged.deleted);
  const updated = Object.keys(staged.edits).filter((row) => !deleted.has(Number(row))).length;
  return updated + staged.inserts.length + staged.deleted.length;
}

export function buildChanges(table: SchemaTable, page: RowsPage, staged: Staged): ChangesBody {
  const names = page.columns.map((column) => column.name);
  const keyColumns = table.columns.filter((column) => column.primaryKey).map((column) => column.name);
  const keyOf = (row: Cell[]) => Object.fromEntries(keyColumns.map((name) => [name, row[names.indexOf(name)]]));
  const named = (values: Record<number, Cell>) => Object.fromEntries(Object.entries(values).map(([col, value]) => [names[Number(col)], value]));
  const deleted = new Set(staged.deleted);
  return {
    schema: table.schema,
    table: table.name,
    updates: Object.entries(staged.edits)
      .filter(([row]) => !deleted.has(Number(row)))
      .map(([row, values]) => ({ key: keyOf(page.rows[Number(row)]), set: named(values) })),
    inserts: staged.inserts.map((row) => named(row.values)),
    deletes: staged.deleted.map((row) => ({ key: keyOf(page.rows[row]) })),
  };
}
