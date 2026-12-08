import { describe, expect, it } from "@jest/globals";
import { splitDatabaseUrl } from "./database-url.js";

describe("splitDatabaseUrl", () => {
  it("takes the schema out of the connection string", () => {
    const { connectionString, schema } = splitDatabaseUrl("postgres://u:p@10.0.0.1:5432/solopg?schema=api&sslmode=require");
    expect(schema).toBe("api");
    expect(connectionString).toBe("postgres://u:p@10.0.0.1:5432/solopg?sslmode=require");
  });

  it("leaves a URL without a schema alone", () => {
    expect(splitDatabaseUrl("postgres://u:p@h:5432/solopg")).toEqual({
      connectionString: "postgres://u:p@h:5432/solopg",
      schema: undefined,
    });
  });
});
