import { expect, it } from "vitest";
import { gridData } from "./grid-data";
import { addNewRow, deleteRows, editCell, editNewCell, emptyStaged, keyColumns, keyOf } from "./staged";
import type { RowsPage, SchemaTable } from "./types";

const column = (name: string, nullable: boolean) => ({ name, type: "text", nullable, default: null, primaryKey: name === "id", generated: false, identity: null, enumValues: null, references: null });
const table: SchemaTable = {
  schema: "public",
  name: "t",
  kind: "table",
  estimatedRows: null,
  columns: [column("id", false), column("status", true), column("note", true)],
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
const names = keyColumns(table);
const key = (id: string) => keyOf(names, page.columns, [id, null, null]);

it("puts new rows on top, applies edits by key and flags deleted rows", () => {
  let staged = editCell(emptyStaged, names, key("1"), "status", "paid", "new");
  staged = deleteRows(staged, names, ['["2"]']);
  staged = editNewCell(addNewRow(staged), 0, "status", "fresh");
  const data = gridData(page, table, staged, []);
  expect(data.rows).toEqual([
    [null, "fresh", null],
    ["1", "paid", null],
    ["2", "paid", "x"],
  ]);
  expect(data.meta.map((row) => [row.id, row.kind, row.dirty])).toEqual([
    ["n0", "new", [false, true, false]],
    ['["1"]', "existing", [false, true, false]],
    ['["2"]', "deleted", [false, false, false]],
  ]);
  expect(data.keys).toEqual([null, { id: "1" }, { id: "2" }]);
  expect(data.originals[1]).toEqual(["1", "new", null]);
  expect(data.nullable).toEqual([false, true, true]);
});

it("shows a staged edit on its own row even when the rows come back in another order", () => {
  const staged = editCell(emptyStaged, names, key("2"), "status", "void", "paid");
  const reordered = { ...page, rows: [page.rows[1], page.rows[0]] };
  expect(gridData(reordered, table, staged, []).rows).toEqual([
    ["2", "void", "x"],
    ["1", "new", null],
  ]);
});

it("shows nothing for a staged edit whose row is not on the page", () => {
  const staged = editCell(emptyStaged, names, key("99"), "status", "void", "paid");
  expect(gridData(page, table, staged, []).rows).toEqual(page.rows);
});

it("leaves out hidden columns", () => {
  const data = gridData(page, table, emptyStaged, ["status"]);
  expect(data.columns.map((c) => c.name)).toEqual(["id", "note"]);
  expect(data.rows[1]).toEqual(["2", "x"]);
  expect(data.originals[1]).toEqual(["2", "x"]);
});

it("treats a column named toString as untouched unless it was edited", () => {
  const odd: SchemaTable = { ...table, columns: [column("id", false), column("toString", true)] };
  const oddPage: RowsPage = {
    columns: [
      { name: "id", type: "integer" },
      { name: "toString", type: "text" },
    ],
    rows: [["1", "a"]],
    hasMore: false,
  };
  const oddNames = keyColumns(odd);
  const plain = gridData(oddPage, odd, addNewRow(emptyStaged), []);
  expect(plain.meta.map((row) => row.dirty)).toEqual([[false, false], [false, false]]);
  expect(plain.rows).toEqual([[null, null], ["1", "a"]]);
  const edited = editCell(emptyStaged, oddNames, keyOf(oddNames, oddPage.columns, ["1", "a"]), "toString", "b", "a");
  const data = gridData(oddPage, odd, edited, []);
  expect(data.rows).toEqual([["1", "b"]]);
  expect(data.meta[0].dirty).toEqual([false, true]);
});
