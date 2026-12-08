import { describe, expect, it } from "@jest/globals";
import { assertSetupCode, assertSignUpOpen } from "./sign-up-gate.js";

describe("assertSignUpOpen", () => {
  it("allows the first account", async () => {
    await expect(assertSignUpOpen({ count: async () => 0 })).resolves.toBeUndefined();
  });

  it("refuses once an account exists", async () => {
    await expect(assertSignUpOpen({ count: async () => 1 })).rejects.toMatchObject({
      status: "FORBIDDEN",
      body: { message: "sign-up is closed" },
    });
  });
});

describe("assertSetupCode", () => {
  it("accepts the matching code", () => {
    expect(() => assertSetupCode("abc", "abc")).not.toThrow();
  });

  it("refuses a wrong, missing or empty code, and refuses everything when none is configured", () => {
    expect(() => assertSetupCode("abd", "abc")).toThrow();
    expect(() => assertSetupCode(null, "abc")).toThrow();
    expect(() => assertSetupCode("", "")).toThrow();
    expect(() => assertSetupCode("abc", "")).toThrow();
  });
});
