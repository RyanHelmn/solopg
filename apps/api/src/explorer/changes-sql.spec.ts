import { describe, expect, it } from "@jest/globals";
import { buildDeleteSql, buildInsertSql, buildUpdateSql } from "./changes-sql.js";

describe("buildUpdateSql", () => {
  it("binds every value and the key as parameters", () => {
    expect(buildUpdateSql("public", "users", ["id"], { id: "7" }, { name: "Ann", bio: null })).toEqual({
      text: 'update "public"."users" set "name" = $1, "bio" = $2 where "id" = $3',
      values: ["Ann", null, "7"],
    });
  });

  it("matches a composite key in primary key order", () => {
    const { text, values } = buildUpdateSql("s", "t", ["a", "b"], { b: "2", a: "1" }, { c: "x" });
    expect(text).toBe('update "s"."t" set "c" = $1 where "a" = $2 and "b" = $3');
    expect(values).toEqual(["x", "1", "2"]);
  });

  it("quotes hostile identifiers and keeps hostile values out of the text", () => {
    const { text, values } = buildUpdateSql('we"ird', "t;drop", ["id"], { id: "1' or '1'='1" }, { 'c"ol': "x'--" });
    expect(text).toBe('update "we""ird"."t;drop" set "c""ol" = $1 where "id" = $2');
    expect(values).toEqual(["x'--", "1' or '1'='1"]);
  });
});

describe("buildInsertSql", () => {
  it("lists the given columns and binds their values", () => {
    expect(buildInsertSql("public", "users", { name: "Ann", bio: null })).toEqual({
      text: 'insert into "public"."users" ("name", "bio") values ($1, $2)',
      values: ["Ann", null],
    });
  });

  it("uses default values when no column is given", () => {
    expect(buildInsertSql("public", "users", {})).toEqual({
      text: 'insert into "public"."users" default values',
      values: [],
    });
  });
});

describe("buildDeleteSql", () => {
  it("deletes by the full key", () => {
    expect(buildDeleteSql("public", "users", ["a", "b"], { a: "1", b: "2" })).toEqual({
      text: 'delete from "public"."users" where "a" = $1 and "b" = $2',
      values: ["1", "2"],
    });
  });
});
