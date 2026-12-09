import { expect, it } from "vitest";
import { isExpandable } from "./grid";

it("offers to expand JSON, multi-line and long values but not short ones or NULL", () => {
  expect(isExpandable({ name: "n", type: "text" }, "short", 200)).toBe(false);
  expect(isExpandable({ name: "n", type: "text" }, "x".repeat(60), 200)).toBe(true);
  expect(isExpandable({ name: "n", type: "text" }, "a\nb", 200)).toBe(true);
  expect(isExpandable({ name: "n", type: "jsonb" }, "{}", 200)).toBe(true);
  expect(isExpandable({ name: "n", type: "jsonb" }, null, 200)).toBe(false);
});
