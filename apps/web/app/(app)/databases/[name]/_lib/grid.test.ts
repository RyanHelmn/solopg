import { expect, it } from "vitest";
import { isExpandable, opensPopover } from "./grid";

const text = { name: "n", type: "text" };
const json = { name: "n", type: "jsonb" };

it("offers to expand JSON, multi-line and truncated values but not short ones or NULL", () => {
  expect(isExpandable(text, "short", false)).toBe(false);
  expect(isExpandable(text, "x".repeat(60), true)).toBe(true);
  expect(isExpandable(text, "a\nb", false)).toBe(true);
  expect(isExpandable(json, "{}", false)).toBe(true);
  expect(isExpandable(json, null, true)).toBe(false);
});

it("edits JSON columns in the popover even when the value is NULL, and short text in place", () => {
  expect(opensPopover(json, null, false)).toBe(true);
  expect(opensPopover(text, null, false)).toBe(false);
  expect(opensPopover(text, "short", false)).toBe(false);
  expect(opensPopover(text, "a\nb", false)).toBe(true);
  expect(opensPopover(text, "long", true)).toBe(true);
});
