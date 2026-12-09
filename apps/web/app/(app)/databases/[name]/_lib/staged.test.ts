import { expect, it } from "vitest";
import {
  addNewRow,
  buildChanges,
  countChanges,
  deleteRows,
  editCell,
  editNewCell,
  emptyStaged,
  selectableIds,
} from "./staged";
import type { RowsPage, SchemaTable } from "./types";

const column = (name: string, primaryKey = false) => ({ name, type: "text", nullable: true, default: null, primaryKey });
const table: SchemaTable = {
  schema: "public",
  name: "orders",
  kind: "table",
  estimatedRows: null,
  columns: [column("id", true), column("status"), column("note")],
};
const page: RowsPage = {
  columns: [
    { name: "id", type: "integer" },
    { name: "status", type: "text" },
    { name: "note", type: "text" },
  ],
  rows: [
    ["1", "new", null],
    ["2", "paid", "x"],
  ],
  hasMore: false,
};

it("stages an edit and drops it again when the value goes back to the original", () => {
  const edited = editCell(emptyStaged, 0, 1, "paid", "new");
  expect(edited.edits).toEqual({ 0: { 1: "paid" } });
  expect(editCell(edited, 0, 1, "new", "new").edits).toEqual({});
});

it("counts updated rows, new rows and deleted rows once each", () => {
  let staged = editCell(emptyStaged, 0, 1, "a", "new");
  staged = editCell(staged, 0, 2, "b", null);
  staged = editCell(staged, 1, 1, "c", "paid");
  staged = addNewRow(staged);
  expect(countChanges(staged)).toBe(3);
  staged = deleteRows(staged, ["r1"]);
  expect(countChanges(staged)).toBe(3);
});

it("builds the request from the original key values", () => {
  let staged = editCell(emptyStaged, 0, 0, "10", "1");
  staged = editCell(staged, 0, 1, null, "new");
  staged = editCell(staged, 0, 2, "memo", null);
  staged = editCell(staged, 1, 1, "void", "paid");
  staged = deleteRows(staged, ["r1"]);
  staged = addNewRow(staged);
  staged = editNewCell(staged, 0, 1, "fresh");
  staged = editNewCell(staged, 0, 2, null);
  expect(buildChanges(table, page, staged)).toEqual({
    schema: "public",
    table: "orders",
    updates: [{ key: { id: "1" }, set: { id: "10", status: null, note: "memo" } }],
    inserts: [{ status: "fresh", note: null }],
    deletes: [{ key: { id: "2" } }],
  });
});

it("omits untouched cells of a new row and removes new rows that are deleted", () => {
  const staged = addNewRow(addNewRow(emptyStaged));
  expect(buildChanges(table, page, staged).inserts).toEqual([{}, {}]);
  const next = deleteRows(staged, ["n0"]);
  expect(next.inserts.map((row) => row.id)).toEqual([1]);
  expect(next.deleted).toEqual([]);
});

it("lists the rows that can be ticked", () => {
  const staged = deleteRows(addNewRow(emptyStaged), ["r0"]);
  expect(selectableIds(page, staged)).toEqual(["n0", "r1"]);
});
