import { z } from "zod";
import type { Cell, Column, SchemaTable } from "./types";

export type Key = Record<string, Cell>;
export type StagedEdit = { key: Key; set: Record<string, Cell> };
export type NewRow = { id: number; values: Record<string, Cell> };

export type Staged = {
  nextId: number;
  edits: Record<string, StagedEdit>;
  inserts: NewRow[];
  deleted: Record<string, Key>;
};

export type ChangesBody = {
  schema: string;
  table: string;
  updates: { key: Key; set: Record<string, Cell> }[];
  inserts: Record<string, Cell>[];
  deletes: { key: Key }[];
};

export type SaveResult = { updated: number; inserted: number; deleted: number; undo: ChangesBody };

export const MAX_CHANGES = 500;

export function dict(): Record<string, Cell> {
  return Object.create(null);
}

export const emptyStaged: Staged = { nextId: 0, edits: {}, inserts: [], deleted: {} };

const keyIdSchema = z.array(z.string().nullable());

export const newRowId = (id: number) => `n${id}`;

export function keyColumns(table: SchemaTable) {
  return table.columns.filter((column) => column.primaryKey).map((column) => column.name);
}

export function keyOf(names: string[], columns: Column[], row: Cell[]): Key {
  return Object.fromEntries(names.map((name) => [name, row[columns.findIndex((column) => column.name === name)] ?? null]));
}

export function rowId(names: string[], key: Key) {
  return JSON.stringify(names.map((name) => key[name]));
}

function keyFromId(names: string[], id: string): Key {
  const values = keyIdSchema.parse(JSON.parse(id));
  return Object.fromEntries(names.map((name, index) => [name, values[index]]));
}

export function editCell(staged: Staged, names: string[], key: Key, column: string, value: Cell, original: Cell): Staged {
  const id = rowId(names, key);
  const set = Object.assign(dict(), staged.edits[id]?.set);
  if (value === original) delete set[column];
  else set[column] = value;
  const edits = { ...staged.edits };
  if (Object.keys(set).length === 0) delete edits[id];
  else edits[id] = { key, set };
  return { ...staged, edits };
}

export function editNewCell(staged: Staged, id: number, column: string, value: Cell): Staged {
  return {
    ...staged,
    inserts: staged.inserts.map((row) => (row.id === id ? { ...row, values: Object.assign(dict(), row.values, { [column]: value }) } : row)),
  };
}

export function addNewRow(staged: Staged): Staged {
  return { ...staged, nextId: staged.nextId + 1, inserts: [{ id: staged.nextId, values: dict() }, ...staged.inserts] };
}

export function deleteRows(staged: Staged, names: string[], ids: string[]): Staged {
  const created = ids.filter((id) => id.startsWith("n"));
  const existing = ids.filter((id) => !id.startsWith("n"));
  return {
    ...staged,
    inserts: staged.inserts.filter((row) => !created.includes(newRowId(row.id))),
    deleted: { ...staged.deleted, ...Object.fromEntries(existing.map((id) => [id, keyFromId(names, id)])) },
  };
}

export function countChanges(staged: Staged) {
  const updated = Object.keys(staged.edits).filter((id) => !(id in staged.deleted)).length;
  return updated + staged.inserts.length + Object.keys(staged.deleted).length;
}

export function buildChanges(table: SchemaTable, staged: Staged): ChangesBody {
  return {
    schema: table.schema,
    table: table.name,
    updates: Object.entries(staged.edits)
      .filter(([id]) => !(id in staged.deleted))
      .map(([, { key, set }]) => ({ key, set })),
    inserts: staged.inserts.map((row) => row.values),
    deletes: Object.values(staged.deleted).map((key) => ({ key })),
  };
}
