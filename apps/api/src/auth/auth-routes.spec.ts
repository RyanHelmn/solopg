import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import { Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import request from "supertest";
import type { Env } from "../startup/env.js";
import { authOptions } from "./auth.factory.js";
import { mountAuth } from "./mount-auth.js";

@Module({})
class EmptyModule {}

const env: Env = {
  databaseUrl: "",
  secret: "x".repeat(32),
  baseUrl: "http://localhost:3000",
  webOrigin: "http://localhost:3001",
};

describe("auth routes", () => {
  let app: NestExpressApplication;
  let db: Record<string, Record<string, unknown>[]>;

  beforeEach(async () => {
    db = { user: [], session: [], account: [], verification: [], rateLimit: [] };
    const auth = betterAuth({
      database: memoryAdapter(db),
      ...authOptions(env, { count: async () => db.user.length }),
    });
    app = await NestFactory.create<NestExpressApplication>(EmptyModule, { bodyParser: false, logger: false });
    mountAuth(app, auth);
    app.useBodyParser("json");
    await app.init();
  });

  afterEach(() => app.close());

  it("rate limits sign-in per socket address however the client spoofs x-forwarded-for", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) {
      const res = await request(app.getHttpServer())
        .post("/api/auth/sign-in/email")
        .set("Origin", env.webOrigin)
        .set("X-Forwarded-For", `203.0.113.${i + 1}`)
        .send({ email: "a@b.test", password: "wrong-password" });
      statuses.push(res.status);
    }
    expect(statuses.slice(0, 3)).not.toContain(429);
    expect(statuses.slice(3)).toEqual([429, 429, 429]);
  });

  it("refuses sign-up once a user exists", async () => {
    db.user.push({ id: "u1", email: "owner@b.test", name: "Owner", emailVerified: false, createdAt: new Date(), updatedAt: new Date() });
    const res = await request(app.getHttpServer())
      .post("/api/auth/sign-up/email")
      .set("Origin", env.webOrigin)
      .send({ email: "new@b.test", password: "correct-horse-battery", name: "New" });
    expect(res.status).toBe(403);
    expect(res.body.message).toBe("sign-up is closed");
  });
});
