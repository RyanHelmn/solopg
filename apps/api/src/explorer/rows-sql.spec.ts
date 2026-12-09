import { describe, expect, it } from "@jest/globals";
import { type RowFilter, type RowsQuery, buildRowsSql, parseFilters } from "./rows-sql.js";

const base: RowsQuery = { schema: "public", table: "users", dir: "asc", filters: [], primaryKey: [], limit: 100, offset: 0 };

describe("buildRowsSql", () => {
  it("selects a page with one extra row to detect more", () => {
    expect(buildRowsSql(base)).toEqual({
      text: 'select * from "public"."users" limit $1 offset $2',
      values: [101, 0],
    });
  });

  it.each([
    ["eq", '"age" = $1'],
    ["neq", '"age" <> $1'],
    ["gt", '"age" > $1'],
    ["gte", '"age" >= $1'],
    ["lt", '"age" < $1'],
    ["lte", '"age" <= $1'],
  ] as const)("compares with %s using a bind parameter", (op, condition) => {
    const { text, values } = buildRowsSql({ ...base, filters: [{ column: "age", op, value: "7" }] });
    expect(text).toBe(`select * from "public"."users" where ${condition} limit $2 offset $3`);
    expect(values).toEqual(["7", 101, 0]);
  });

  it("escapes like wildcards for contains and starts", () => {
    const filters: RowFilter[] = [
      { column: "a", op: "contains", value: "50%_\\x" },
      { column: "b", op: "starts", value: "p_" },
    ];
    const { text, values } = buildRowsSql({ ...base, filters });
    expect(text).toContain('"a"::text ilike $1 and "b"::text ilike $2');
    expect(values).toEqual(["%50\\%\\_\\\\x%", "p\\_%", 101, 0]);
  });

  it("uses no parameter for null and notnull", () => {
    const filters: RowFilter[] = [
      { column: "a", op: "null" },
      { column: "b", op: "notnull" },
      { column: "c", op: "eq", value: "x" },
    ];
    const { text, values } = buildRowsSql({ ...base, filters });
    expect(text).toBe('select * from "public"."users" where "a" is null and "b" is not null and "c" = $1 limit $2 offset $3');
    expect(values).toEqual(["x", 101, 0]);
  });

  it("sorts in the requested direction", () => {
    expect(buildRowsSql({ ...base, sort: "name", dir: "desc" }).text).toContain('order by "name" desc limit');
    expect(buildRowsSql({ ...base, sort: "name" }).text).toContain('order by "name" asc limit');
  });

  it("orders by the primary key when no sort is chosen", () => {
    expect(buildRowsSql({ ...base, primaryKey: ["tenant", "id"] }).text).toBe(
      'select * from "public"."users" order by "tenant" asc, "id" asc limit $1 offset $2',
    );
  });

  it("puts the chosen sort first and the primary key after it as tie-break", () => {
    expect(buildRowsSql({ ...base, sort: "name", dir: "desc", primaryKey: ["id"] }).text).toContain(
      'order by "name" desc, "id" asc limit',
    );
  });

  it("does not repeat a key column that is already the sort column", () => {
    expect(buildRowsSql({ ...base, sort: "tenant", primaryKey: ["tenant", "id"] }).text).toContain(
      'order by "tenant" asc, "id" asc limit',
    );
    expect(buildRowsSql({ ...base, sort: "id", dir: "desc", primaryKey: ["id"] }).text).toContain('order by "id" desc limit');
  });

  it("quotes hostile key columns", () => {
    expect(buildRowsSql({ ...base, primaryKey: ['i"d'] }).text).toContain('order by "i""d" asc');
  });

  it("quotes hostile names and keeps values out of the text", () => {
    const { text, values } = buildRowsSql({
      ...base,
      schema: 'pub"; drop table x; --',
      table: 'u";select 1;"',
      sort: 'n"; --',
      filters: [{ column: 'c" or 1=1 --', op: "eq", value: "'; drop table x; --" }],
    });
    expect(text).toBe(
      'select * from "pub""; drop table x; --"."u"";select 1;""" where "c"" or 1=1 --" = $1 order by "n""; --" asc limit $2 offset $3',
    );
    expect(values).toEqual(["'; drop table x; --", 101, 0]);
  });
});

describe("parseFilters", () => {
  it("returns no filters when none are given", () => {
    expect(parseFilters(undefined)).toEqual([]);
  });

  it("parses valid filters", () => {
    const raw = JSON.stringify([
      { column: "a", op: "eq", value: "1" },
      { column: "b", op: "null", value: "ignored" },
    ]);
    expect(parseFilters(raw)).toEqual([{ column: "a", op: "eq", value: "1" }, { column: "b", op: "null" }]);
  });

  it.each([
    ["not json", "{"],
    ["not an array", "{}"],
    ["too many", JSON.stringify(Array.from({ length: 21 }, () => ({ column: "a", op: "null" })))],
    ["unknown op", JSON.stringify([{ column: "a", op: "like", value: "x" }])],
    ["missing column", JSON.stringify([{ op: "null" }])],
    ["missing value", JSON.stringify([{ column: "a", op: "eq" }])],
    ["null entry", "[null]"],
  ])("rejects filters that are %s", (_label, raw) => {
    expect(() => parseFilters(raw)).toThrow();
  });
});
