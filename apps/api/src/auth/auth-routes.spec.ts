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
  setupCode: "0123456789abcdef01234567",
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

  it("rate limits sign-in to 5 per minute per forwarded client address", async () => {
    const attempt = (ip: string) =>
      request(app.getHttpServer())
        .post("/api/auth/sign-in/email")
        .set("Origin", env.webOrigin)
        .set("X-Forwarded-For", ip)
        .send({ email: "a@b.test", password: "wrong-password" });
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) statuses.push((await attempt("203.0.113.1")).status);
    expect(statuses.slice(0, 5)).not.toContain(429);
    expect(statuses[5]).toBe(429);
    expect((await attempt("203.0.113.2")).status).not.toBe(429);
  });

  it("rate limits sign-up to 5 per minute per client", async () => {
    const attempt = () =>
      request(app.getHttpServer())
        .post("/api/auth/sign-up/email")
        .set("Origin", env.webOrigin)
        .set("X-Forwarded-For", "203.0.113.1")
        .set("x-setup-code", "nope")
        .send({ email: "new@b.test", password: "correct-horse-battery", name: "New" });
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) statuses.push((await attempt()).status);
    expect(statuses.slice(0, 5)).not.toContain(429);
    expect(statuses[5]).toBe(429);
  });

  it("caps sign-in at 20 per minute across all clients", async () => {
    let clock = 1_000_000;
    const capped = betterAuth({
      database: memoryAdapter(db),
      ...authOptions(env, { count: async () => db.user.length }, () => clock),
    });
    const cappedApp = await NestFactory.create<NestExpressApplication>(EmptyModule, { bodyParser: false, logger: false });
    mountAuth(cappedApp, capped);
    cappedApp.useBodyParser("json");
    await cappedApp.init();
    const attempt = (i: number) =>
      request(cappedApp.getHttpServer())
        .post("/api/auth/sign-in/email")
        .set("Origin", env.webOrigin)
        .set("X-Forwarded-For", `203.0.113.${i}`)
        .send({ email: "a@b.test", password: "wrong-password" });
    for (let i = 1; i <= 20; i++) expect((await attempt(i)).status).not.toBe(429);
    const blocked = await attempt(21);
    expect(blocked.status).toBe(429);
    expect(blocked.body.message).toBe("Too many sign-in attempts. Try again in a minute.");
    clock += 60_000;
    expect((await attempt(22)).status).not.toBe(429);
    await cappedApp.close();
  });

  const signUp = (code?: string) => {
    const req = request(app.getHttpServer())
      .post("/api/auth/sign-up/email")
      .set("Origin", env.webOrigin);
    if (code !== undefined) req.set("x-setup-code", code);
    return req.send({ email: "new@b.test", password: "correct-horse-battery", name: "New" });
  };
  const wrongCode = "The setup code is wrong. Run 'solopg setup-code' on the server to see it.";

  it("refuses sign-up without or with a wrong setup code", async () => {
    for (const code of [undefined, "", "nope"]) {
      const res = await signUp(code);
      expect(res.status).toBe(403);
      expect(res.body.message).toBe(wrongCode);
    }
    expect(db.user).toHaveLength(0);
  });

  it("accepts sign-up with the right setup code", async () => {
    await signUp(env.setupCode).expect(200);
    expect(db.user).toHaveLength(1);
  });

  it("says sign-up is closed before asking for a setup code", async () => {
    db.user.push({ id: "u1", email: "owner@b.test", name: "Owner", emailVerified: false, createdAt: new Date(), updatedAt: new Date() });
    const res = await signUp();
    expect(res.status).toBe(403);
    expect(res.body.message).toBe("sign-up is closed");
  });

  it("refuses sign-up once a user exists", async () => {
    db.user.push({ id: "u1", email: "owner@b.test", name: "Owner", emailVerified: false, createdAt: new Date(), updatedAt: new Date() });
    const res = await signUp(env.setupCode);
    expect(res.status).toBe(403);
    expect(res.body.message).toBe("sign-up is closed");
  });
});
