import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { createTestApp } from "../testing/create-test-app.js";

describe("GET /setup", () => {
  let app: INestApplication;
  let accountExists: Awaited<ReturnType<typeof createTestApp>>["accountExists"];

  beforeEach(async () => {
    ({ app, accountExists } = await createTestApp(false));
  });

  afterEach(() => app.close());

  it("is false with no user and needs no session", async () => {
    const res = await request(app.getHttpServer()).get("/setup").expect(200);
    expect(res.body).toEqual({ accountExists: false });
  });

  it("is true once a user exists and exposes nothing else", async () => {
    accountExists.mockResolvedValue(true);
    const res = await request(app.getHttpServer()).get("/setup").expect(200);
    expect(res.body).toEqual({ accountExists: true });
    expect(Object.keys(res.body)).toHaveLength(1);
  });
});
