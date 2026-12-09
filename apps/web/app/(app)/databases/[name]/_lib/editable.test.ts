import { expect, it } from "vitest";
import { readOnlyReason } from "./editable";
import type { SchemaTable } from "./types";

const column = (name: string, primaryKey: boolean) => ({ name, type: "integer", nullable: false, default: null, primaryKey });
const table = (kind: SchemaTable["kind"], primaryKey: boolean): SchemaTable => ({
  schema: "public",
  name: "t",
  kind,
  estimatedRows: null,
  columns: [column("id", primaryKey)],
});

it("allows tables and partitioned tables that have a primary key", () => {
  expect(readOnlyReason(table("table", true))).toBeNull();
  expect(readOnlyReason(table("partitioned table", true))).toBeNull();
});

it("says why a table cannot be edited", () => {
  expect(readOnlyReason(table("view", true))).toBe("Read-only: this is a view");
  expect(readOnlyReason(table("materialized view", false))).toBe("Read-only: this is a materialized view");
  expect(readOnlyReason(table("table", false))).toBe("Read-only: this table has no primary key");
});
