import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { HISTORY_LIMIT, HISTORY_SQL_MAX, addHistory, clearHistory, parseHistory, readHistoryRaw } from "./history";

const read = (name: string) => parseHistory(readHistoryRaw(name));

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

it("adds newest first and records failures", () => {
  addHistory("shop", "select 1", false, 1);
  addHistory("shop", "select 2", true, 2);
  expect(read("shop")).toEqual([
    { sql: "select 2", ranAt: 2, failed: true },
    { sql: "select 1", ranAt: 1, failed: false },
  ]);
});

it("moves a repeated query to the top instead of duplicating it", () => {
  addHistory("shop", "select 1", false, 1);
  addHistory("shop", "select 2", false, 2);
  addHistory("shop", "  select 1\n", true, 3);
  expect(read("shop")).toEqual([
    { sql: "select 1", ranAt: 3, failed: true },
    { sql: "select 2", ranAt: 2, failed: false },
  ]);
});

it("keeps only the newest 50 queries", () => {
  for (let i = 0; i < 60; i++) addHistory("shop", `select ${i}`, false, i);
  const entries = read("shop");
  expect(entries).toHaveLength(HISTORY_LIMIT);
  expect(entries[0].sql).toBe("select 59");
  expect(entries.at(-1)?.sql).toBe("select 10");
});

it("keeps databases separate and clears one at a time", () => {
  addHistory("shop", "select 1", false, 1);
  addHistory("blog", "select 2", false, 2);
  clearHistory("shop");
  expect(read("shop")).toEqual([]);
  expect(read("blog")).toHaveLength(1);
});

it("ignores blank queries and corrupt storage", () => {
  addHistory("shop", "  \n", false, 1);
  expect(read("shop")).toEqual([]);
  localStorage.setItem("solopg:sql-history:shop", "{nope");
  expect(read("shop")).toEqual([]);
});

it("does not record queries longer than the cap", () => {
  addHistory("shop", "x".repeat(HISTORY_SQL_MAX), false, 1);
  addHistory("shop", "x".repeat(HISTORY_SQL_MAX + 1), false, 2);
  expect(read("shop")).toHaveLength(1);
});

it("survives storage that throws", () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("blocked");
  });
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("full");
  });
  expect(() => addHistory("shop", "select 1", false, 1)).not.toThrow();
  expect(read("shop")).toEqual([]);
  expect(() => clearHistory("shop")).not.toThrow();
});
