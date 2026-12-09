import { expect, it } from "vitest";
import { addNewRow, buildChanges, countChanges, deleteRows, editCell, editNewCell, emptyStaged, keyColumns, keyOf, rowId } from "./staged";
import type { Column, SchemaTable } from "./types";

const column = (name: string, primaryKey = false) => ({ name, type: "text", nullable: true, default: null, primaryKey, generated: false, identity: null, enumValues: null, references: null });
const table: SchemaTable = {
  schema: "public",
  name: "orders",
  kind: "table",
  estimatedRows: null,
  columns: [column("id", true), column("status"), column("note")],
};
const pk = keyColumns(table);
const columns: Column[] = table.columns.map((c) => ({ name: c.name, type: c.type }));
const key = (id: string) => keyOf(pk, columns, [id, null, null]);

it("takes the key from the primary key columns in order and serialises it", () => {
  expect(pk).toEqual(["id"]);
  expect(key("7")).toEqual({ id: "7" });
  expect(rowId(pk, key("7"))).toBe('["7"]');
});

it("stages an edit against the row's key and drops it when the value goes back", () => {
  const edited = editCell(emptyStaged, pk, key("1"), "status", "paid", "new");
  expect(edited.edits['["1"]']).toEqual({ key: { id: "1" }, set: { status: "paid" } });
  expect(editCell(edited, pk, key("1"), "status", "new", "new").edits).toEqual({});
});

it("counts updated rows, new rows and deleted rows once each", () => {
  let staged = editCell(emptyStaged, pk, key("1"), "status", "a", "new");
  staged = editCell(staged, pk, key("1"), "note", "b", null);
  staged = editCell(staged, pk, key("2"), "status", "c", "paid");
  staged = addNewRow(staged);
  expect(countChanges(staged)).toBe(3);
  staged = deleteRows(staged, pk, ['["2"]']);
  expect(countChanges(staged)).toBe(3);
});

it("builds the request from the stored keys, with no page needed", () => {
  let staged = editCell(emptyStaged, pk, key("1"), "id", "10", "1");
  staged = editCell(staged, pk, key("1"), "status", null, "new");
  staged = editCell(staged, pk, key("2"), "status", "void", "paid");
  staged = deleteRows(staged, pk, ['["2"]']);
  staged = editNewCell(addNewRow(staged), 0, "status", "fresh");
  staged = editNewCell(staged, 0, "note", "");
  expect(buildChanges(table, staged)).toEqual({
    schema: "public",
    table: "orders",
    updates: [{ key: { id: "1" }, set: { id: "10", status: null } }],
    inserts: [{ status: "fresh", note: "" }],
    deletes: [{ key: { id: "2" } }],
  });
});

it("omits untouched cells of a new row and removes new rows that are deleted", () => {
  const staged = addNewRow(addNewRow(emptyStaged));
  expect(buildChanges(table, staged).inserts).toEqual([{}, {}]);
  const next = deleteRows(staged, pk, ["n0"]);
  expect(next.inserts.map((row) => row.id)).toEqual([1]);
  expect(next.deleted).toEqual({});
});

it("keeps composite keys in primary key column order", () => {
  const composite: SchemaTable = { ...table, columns: [column("b", true), column("a", true), column("v")] };
  const names = keyColumns(composite);
  expect(rowId(names, { b: "2", a: "1" })).toBe('["2","1"]');
  expect(deleteRows(emptyStaged, names, ['["2","1"]']).deleted).toEqual({ '["2","1"]': { b: "2", a: "1" } });
});

it("stages an edit to a column named __proto__ without touching prototypes", () => {
  const staged = editCell(emptyStaged, pk, key("1"), "__proto__", "x", "y");
  const [update] = buildChanges(table, staged).updates;
  expect(Object.getPrototypeOf(update.set)).toBeNull();
  expect(JSON.stringify(update.set)).toBe('{"__proto__":"x"}');
  expect(({} as Record<string, unknown>).x).toBeUndefined();
  const created = editNewCell(addNewRow(emptyStaged), 0, "__proto__", "z");
  expect(JSON.stringify(buildChanges(table, created).inserts)).toBe('[{"__proto__":"z"}]');
  expect(editCell(staged, pk, key("1"), "__proto__", "y", "y").edits).toEqual({});
});
