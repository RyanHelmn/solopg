import { expect, it } from "vitest";
import { changesSchema, confirmation, formatDuration, resultLabel, rowsShown } from "./results";
import type { StatementResult } from "./types";

const result = (patch: Partial<StatementResult>): StatementResult => ({
  command: "SELECT",
  rowCount: 0,
  columns: [],
  rows: [],
  truncated: false,
  ...patch,
});

const select = (rowCount: number, shown = rowCount, truncated = false) =>
  result({ rowCount, truncated, columns: [{ name: "id", type: "integer" }], rows: Array.from({ length: shown }, () => ["1"]) });

it("labels tabs with the command and count", () => {
  expect(resultLabel(select(1000))).toBe("SELECT 1,000");
  expect(resultLabel(result({ command: "UPDATE", rowCount: 3 }))).toBe("UPDATE 3");
  expect(resultLabel(result({ command: "CREATE", rowCount: null }))).toBe("CREATE");
  expect(resultLabel(result({ command: "CREATE", rowCount: 0 }))).toBe("CREATE");
});

it("words the confirmation for statements without a result set", () => {
  expect(confirmation(result({ command: "UPDATE", rowCount: 3 }))).toBe("UPDATE: 3 rows affected");
  expect(confirmation(result({ command: "DELETE", rowCount: 1 }))).toBe("DELETE: 1 row affected");
  expect(confirmation(result({ command: "CREATE TABLE", rowCount: null }))).toBe("CREATE TABLE done");
});

it("describes rows shown and truncation", () => {
  expect(rowsShown(select(1))).toBe("1 row");
  expect(rowsShown(select(42))).toBe("42 rows");
  expect(rowsShown(select(20_000, 1000, true))).toBe("Showing the first 1,000 of 20,000 rows");
});

it("formats durations", () => {
  expect(formatDuration(18)).toBe("18 ms");
  expect(formatDuration(0.4)).toBe("0 ms");
  expect(formatDuration(999.6)).toBe("1.0 s");
  expect(formatDuration(1234)).toBe("1.2 s");
});

it("only plain selects leave the schema alone", () => {
  expect(changesSchema([select(1)])).toBe(false);
  expect(changesSchema([select(1), result({ command: "CREATE", rowCount: null })])).toBe(true);
});
