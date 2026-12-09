import { expect, it } from "vitest";
import { defaultSchema, schemaNames } from "./schema-tables";
import type { SchemaTable } from "./types";

const table = (schema: string, name: string): SchemaTable => ({ schema, name, kind: "table", estimatedRows: null, columns: [] });

it("lists each schema once, in order", () => {
  expect(schemaNames([table("app", "a"), table("public", "b"), table("app", "c")])).toEqual(["app", "public"]);
});

it("prefers public and otherwise takes the first schema", () => {
  expect(defaultSchema([table("app", "a"), table("public", "b")])).toBe("public");
  expect(defaultSchema([table("billing", "a"), table("app", "b")])).toBe("billing");
});
