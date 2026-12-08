import { createHash, timingSafeEqual } from "node:crypto";
import { APIError } from "better-auth/api";

export async function assertSignUpOpen(users: { count(): Promise<number> }): Promise<void> {
  if ((await users.count()) > 0) {
    throw new APIError("FORBIDDEN", { message: "sign-up is closed" });
  }
}

const digest = (value: string) => createHash("sha256").update(value).digest();

export function assertSetupCode(given: string | null | undefined, expected: string): void {
  if (!expected || !given || !timingSafeEqual(digest(given), digest(expected))) {
    throw new APIError("FORBIDDEN", {
      message: "The setup code is wrong. Run 'solopg setup-code' on the server to see it.",
    });
  }
}
