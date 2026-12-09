import { expect, it } from "vitest";
import { sqlNamespace } from "./sql-namespace";

it("groups tables by schema with their columns", () => {
  const namespace = sqlNamespace({
    tables: [
      {
        schema: "public",
        name: "orders",
        kind: "table",
        estimatedRows: null,
        columns: [{ name: "id", type: "integer", nullable: false, default: null, primaryKey: true, generated: false, identity: null, enumValues: null, references: null }],
      },
    ],
  });
  expect(namespace).toEqual({
    public: {
      orders: {
        self: { label: "orders", type: "class", detail: "table" },
        children: [{ label: "id", type: "property", detail: "integer" }],
      },
    },
  });
});
