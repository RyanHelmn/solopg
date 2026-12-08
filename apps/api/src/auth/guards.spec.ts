import { afterEach, describe, expect, it } from "@jest/globals";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { createTestApp, WEB_ORIGIN } from "../testing/create-test-app.js";

describe("guards", () => {
  let app: INestApplication;

  afterEach(() => app.close());

  it("answers 401 without a session on every protected route and never reaches the CLI", async () => {
    const { app: created, cli } = await createTestApp(false);
    app = created;
    const server = app.getHttpServer();
    await request(server).get("/status").expect(401);
    await request(server).get("/databases").expect(401);
    await request(server).post("/databases").send({ name: "shop" }).expect(401);
    await request(server).get("/databases/shop/urls").expect(401);
    await request(server).delete("/databases/shop").expect(401);
    await request(server).post("/databases/shop/branches").send({ name: "dev" }).expect(401);
    await request(server).post("/databases/shop/branches/dev/refresh").expect(401);
    await request(server).post("/databases/shop/expose").expect(401);
    await request(server).delete("/databases/shop/expose").expect(401);
    await request(server).get("/config").expect(401);
    await request(server).patch("/config").send({ key: "CLUSTER", value: "x" }).expect(401);
    expect(cli.run).not.toHaveBeenCalled();
  });

  it("serves /health without a session", async () => {
    const { app: created, getSession } = await createTestApp(false);
    app = created;
    const res = await request(app.getHttpServer()).get("/health").expect(200);
    expect(res.body).toEqual({ ok: true });
    expect(getSession).not.toHaveBeenCalled();
  });

  it("lets a signed-in request through", async () => {
    const { app: created, cli } = await createTestApp(true);
    app = created;
    cli.run.mockResolvedValue("");
    await request(app.getHttpServer()).get("/databases").expect(200);
  });

  it("rejects state-changing requests from another origin but allows the web origin and no origin", async () => {
    const { app: created, cli } = await createTestApp(true);
    app = created;
    cli.run.mockResolvedValue("");
    const server = app.getHttpServer();
    await request(server).delete("/databases/shop").set("Origin", "https://evil.example").expect(403);
    await request(server).post("/databases/shop/expose").set("Origin", "https://evil.example").expect(403);
    await request(server).patch("/config").set("Origin", "null").send({ key: "CLUSTER", value: "x" }).expect(403);
    expect(cli.run).not.toHaveBeenCalled();
    await request(server).delete("/databases/shop").set("Origin", WEB_ORIGIN).expect(204);
    await request(server).delete("/databases/shop").expect(204);
    await request(server).get("/databases").set("Origin", "https://evil.example").expect(200);
  });
});
