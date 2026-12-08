import { PrismaPg } from "@prisma/adapter-pg";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { PrismaClient } from "../generated/prisma/client.js";
import type { Env } from "../startup/env.js";
import { splitDatabaseUrl } from "./database-url.js";
import { assertSignUpOpen } from "./sign-up-gate.js";

export function createPrisma(env: Env) {
  const { connectionString, schema } = splitDatabaseUrl(env.databaseUrl);
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }, { schema }) });
}

export function authOptions(env: Env, users: { count(): Promise<number> }) {
  return {
    secret: env.secret,
    baseURL: env.baseUrl,
    trustedOrigins: [env.webOrigin],
    emailAndPassword: { enabled: true },
    rateLimit: { enabled: true, storage: "database" as const },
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
