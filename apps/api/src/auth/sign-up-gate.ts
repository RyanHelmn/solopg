import { APIError } from "better-auth/api";

export async function assertSignUpOpen(users: { count(): Promise<number> }): Promise<void> {
  if ((await users.count()) > 0) {
    throw new APIError("FORBIDDEN", { message: "sign-up is closed" });
  }
}
