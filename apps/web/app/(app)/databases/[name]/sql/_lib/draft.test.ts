import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { loadDraft, saveDraft } from "./draft";

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

it("saves, loads and removes a draft", () => {
  saveDraft("shop", "select 1");
  expect(loadDraft("shop")).toBe("select 1");
  saveDraft("shop", "");
  expect(loadDraft("shop")).toBe("");
});

it("treats throwing storage as empty and ignores failed writes", () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("blocked");
  });
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("full");
  });
  vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
    throw new Error("blocked");
  });
  expect(loadDraft("shop")).toBe("");
  expect(() => saveDraft("shop", "select 1")).not.toThrow();
  expect(() => saveDraft("shop", "")).not.toThrow();
});
