import { expect, it } from "vitest";
import { columnReadOnly, readOnlyReason } from "./editable";
import type { SchemaTable } from "./types";

const column = (name: string, primaryKey: boolean) => ({ name, type: "integer", nullable: false, default: null, primaryKey, generated: false, identity: null, enumValues: null, references: null });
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

it("locks generated columns, always-identity columns and auto-generated keys, but not natural keys or plain defaults", () => {
  const plain = column("id", false);
  expect(columnReadOnly({ ...plain, generated: true, default: "lower(a)" })).toBe(true);
  expect(columnReadOnly({ ...plain, primaryKey: true, default: "nextval('s'::regclass)" })).toBe(true);
  expect(columnReadOnly({ ...plain, primaryKey: true, identity: "default" })).toBe(true);
  expect(columnReadOnly({ ...plain, identity: "always" })).toBe(true);
  expect(columnReadOnly({ ...plain, identity: "default" })).toBe(false);
  expect(columnReadOnly({ ...plain, primaryKey: true })).toBe(false);
  expect(columnReadOnly({ ...plain, default: "now()" })).toBe(false);
});
