import { afterEach, expect, it } from "vitest";
import { SAVES_LIMIT, clearSaves, flipSave, readSaves, recordSave, subscribeSaves, summarizeSave } from "./saves";

const undo = (table: string) => ({ schema: "public", table, updates: [], inserts: [], deletes: [] });
const save = (table: string) => ({ schema: "public", table, updated: 1, inserted: 0, deleted: 0, undo: undo(table) });

afterEach(() => {
  clearSaves("a");
  clearSaves("b");
});

it("keeps the newest save first", () => {
  recordSave("a", save("one"));
  recordSave("a", save("two"));
  expect(readSaves("a").map((entry) => entry.table)).toEqual(["two", "one"]);
});

it("keeps each database apart", () => {
  recordSave("a", save("one"));
  expect(readSaves("b")).toEqual([]);
  recordSave("b", save("two"));
  expect(readSaves("a")).toHaveLength(1);
  clearSaves("a");
  expect(readSaves("b")).toHaveLength(1);
});

it("keeps at most 50 saves", () => {
  for (let i = 0; i < SAVES_LIMIT + 5; i++) recordSave("a", save(`t${i}`));
  const entries = readSaves("a");
  expect(entries).toHaveLength(SAVES_LIMIT);
  expect(entries[0].table).toBe(`t${SAVES_LIMIT + 4}`);
  expect(entries.at(-1)?.table).toBe("t5");
});

it("flips an entry in place with the new undo body and notifies listeners", () => {
  recordSave("a", save("one"));
  const [entry] = readSaves("a");
  let calls = 0;
  const stop = subscribeSaves(() => calls++);
  flipSave("a", entry.id, undo("redo"));
  stop();
  expect(calls).toBe(1);
  expect(readSaves("a")[0]).toMatchObject({ id: entry.id, undone: true, undo: undo("redo") });
  flipSave("a", entry.id, undo("again"));
  expect(readSaves("a")[0].undone).toBe(false);
});

it("returns a stable snapshot until something changes", () => {
  expect(readSaves("a")).toBe(readSaves("a"));
});

it("summarizes without zero parts", () => {
  expect(summarizeSave({ updated: 2, inserted: 1, deleted: 1 })).toBe("2 edited · 1 added · 1 deleted");
  expect(summarizeSave({ updated: 0, inserted: 3, deleted: 0 })).toBe("3 added");
});
