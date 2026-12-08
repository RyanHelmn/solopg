import { describe, expect, it } from "@jest/globals";
import { assertSignUpOpen } from "./sign-up-gate.js";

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
