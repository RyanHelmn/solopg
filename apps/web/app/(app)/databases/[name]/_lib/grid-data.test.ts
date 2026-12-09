import { expect, it } from "vitest";
import { gridData } from "./grid-data";
import { addNewRow, deleteRows, editCell, editNewCell, emptyStaged } from "./staged";
import type { RowsPage, SchemaTable } from "./types";

const column = (name: string, nullable: boolean) => ({ name, type: "text", nullable, default: null, primaryKey: name === "id" });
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

it("puts new rows on top, applies edits and flags deleted rows", () => {
  let staged = editCell(emptyStaged, 0, 1, "paid", "new");
  staged = deleteRows(staged, ["r1"]);
  staged = editNewCell(addNewRow(staged), 0, 1, "fresh");
  const data = gridData(page, table, staged, []);
  expect(data.rows).toEqual([
    [null, "fresh", null],
    ["1", "paid", null],
    ["2", "paid", "x"],
  ]);
  expect(data.meta.map((row) => [row.id, row.kind, row.dirty])).toEqual([
    ["n0", "new", [false, true, false]],
    ["r0", "existing", [false, true, false]],
    ["r1", "deleted", [false, false, false]],
  ]);
  expect(data.nullable).toEqual([false, true, true]);
});

it("leaves out hidden columns and maps back to the full column positions", () => {
  const data = gridData(page, table, emptyStaged, ["status"]);
  expect(data.columns.map((c) => c.name)).toEqual(["id", "note"]);
  expect(data.rows[1]).toEqual(["2", "x"]);
  expect(data.indexes).toEqual([0, 2]);
});
