import { afterEach, describe, expect, it } from "@jest/globals";
import { Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { mountAuth } from "./mount-auth.js";

@Module({})
class EmptyModule {}

describe("mountAuth", () => {
  let app: NestExpressApplication;

  afterEach(() => app.close());

  it("hands /api/auth/* requests to the better-auth handler with the body unread", async () => {
    app = await NestFactory.create<NestExpressApplication>(EmptyModule, { bodyParser: false, logger: false });
    const handler = async (req: Request) => Response.json({ path: new URL(req.url).pathname, body: await req.text() });
    mountAuth(app, { handler });
    app.useBodyParser("json");
    await app.init();

    const res = await request(app.getHttpServer())
      .post("/api/auth/sign-up/email")
      .send({ email: "a@b.test" })
      .expect(200);
    expect(res.body).toEqual({ path: "/api/auth/sign-up/email", body: '{"email":"a@b.test"}' });
  });
});
