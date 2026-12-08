import { PrismaPg } from "@prisma/adapter-pg";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { PrismaClient } from "../generated/prisma/client.js";
import type { Env } from "../startup/env.js";
import { splitDatabaseUrl } from "./database-url.js";
import { assertSetupCode, assertSignUpOpen } from "./sign-up-gate.js";

export function createPrisma(env: Env) {
  const { connectionString, schema } = splitDatabaseUrl(env.databaseUrl);
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }, { schema }) });
}

export function authOptions(env: Env, users: { count(): Promise<number> }, now: () => number = Date.now) {
  let windowStart = 0;
  let signIns = 0;
  return {
    secret: env.secret,
    baseURL: env.baseUrl,
    trustedOrigins: [env.webOrigin],
    emailAndPassword: { enabled: true },
    rateLimit: {
      enabled: true,
      storage: "database" as const,
      customRules: {
        "/sign-in/email": { window: 60, max: 5 },
        "/sign-up/email": { window: 60, max: 5 },
      },
    },
    advanced: { ipAddress: { ipAddressHeaders: ["x-forwarded-for"] } },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path === "/sign-in/email") {
          if (now() - windowStart >= 60_000) {
            windowStart = now();
            signIns = 0;
          }
          if (++signIns > 20) {
            throw new APIError("TOO_MANY_REQUESTS", { message: "Too many sign-in attempts. Try again in a minute." });
          }
        }
        if (ctx.path === "/sign-up/email") {
          await assertSignUpOpen(users);
          assertSetupCode(ctx.headers?.get("x-setup-code"), env.setupCode);
        }
      }),
    },
    databaseHooks: {
      user: { create: { before: () => assertSignUpOpen(users) } },
    },
  };
}

export function createAuth(env: Env, prisma: PrismaClient) {
  return betterAuth({
    database: prismaAdapter(prisma, { provider: "postgresql" }),
    ...authOptions(env, prisma.user),
  });
}

export type Auth = ReturnType<typeof createAuth>;
