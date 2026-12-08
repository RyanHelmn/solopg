import { describe, expect, it } from "vitest";
import { branchNameSchema, nameSchema, toName } from "./names";

describe("toName", () => {
  it.each([
    ["My Database", "my_database"],
    ["  Shop -- EU! ", "shop_eu"],
    ["Café Orders", "cafe_orders"],
    ["_keep_this_", "_keep_this_"],
    ["!!!", ""],
  ])("turns %j into %j", (input, name) => {
    expect(toName(input)).toBe(name);
  });
});

describe("nameSchema", () => {
  it.each(["app", "_x", "a1_b2", "My Shop", "my-db", "a".repeat(63)])("accepts %s", (name) => {
    expect(nameSchema.safeParse(name).success).toBe(true);
  });

  it.each(["", "!!!", "1app", "a".repeat(64)])("rejects %j", (name) => {
    expect(nameSchema.safeParse(name).success).toBe(false);
  });

  it("returns the converted name", () => {
    expect(nameSchema.parse("My Shop")).toBe("my_shop");
  });
});

describe("branchNameSchema", () => {
  it("accepts a combined name of exactly 63 characters", () => {
    expect(branchNameSchema("a".repeat(30)).safeParse("b".repeat(32)).success).toBe(true);
  });

  it("rejects a combined name of 64 characters", () => {
    expect(branchNameSchema("a".repeat(30)).safeParse("b".repeat(33)).success).toBe(false);
  });

  it("still applies the plain name rule", () => {
    expect(branchNameSchema("app").safeParse("1bad").success).toBe(false);
  });
});
