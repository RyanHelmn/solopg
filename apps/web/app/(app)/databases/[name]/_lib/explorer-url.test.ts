import { expect, it } from "vitest";
import { parseLimit, parseOffset, toSearch } from "./explorer-url";

const base = { table: "public.orders", sort: null, filters: [], limit: 50, offset: 0 };

it("omits the default page size and offset", () => {
  expect(toSearch(base)).toBe("?table=public.orders");
  expect(toSearch({ ...base, limit: 100, offset: 200 })).toBe("?table=public.orders&limit=100&offset=200");
});

it("falls back to the defaults for values that are not allowed", () => {
  expect(parseLimit("100")).toBe(100);
  expect(parseLimit("7")).toBe(50);
  expect(parseLimit(null)).toBe(50);
  expect(parseOffset("150")).toBe(150);
  expect(parseOffset("-3")).toBe(0);
  expect(parseOffset("x")).toBe(0);
  expect(parseOffset(null)).toBe(0);
});
