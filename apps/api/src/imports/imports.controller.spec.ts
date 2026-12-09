import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { createTestApp } from "../testing/create-test-app.js";

const URL = "postgres://u:secret@db.example.com:5432/app";

describe("imports routes", () => {
  let app: INestApplication;
  let cli: Awaited<ReturnType<typeof createTestApp>>["cli"];

  beforeEach(async () => {
    ({ app, cli } = await createTestApp());
  });

  afterEach(() => app.close());

  it("POST /imports starts the copy with the connection string on standard input, never as an argument", async () => {
    cli.run.mockResolvedValue("import into shop started\n");
    await request(app.getHttpServer()).post("/imports").send({ name: "shop", url: URL }).expect(204);
    expect(cli.run).toHaveBeenCalledWith(["import", "shop", "--start"], `${URL}\n`);
  });

  it("POST /imports refuses a bad name or something that is not a connection string, without echoing it", async () => {
    await request(app.getHttpServer()).post("/imports").send({ name: "Shop;", url: URL }).expect(400);
    const res = await request(app.getHttpServer()).post("/imports").send({ name: "shop", url: "secret host=x" }).expect(400);
    expect(JSON.stringify(res.body)).not.toContain("secret");
    await request(app.getHttpServer()).post("/imports").send({ name: "shop", url: `${URL}\n--refresh` }).expect(400);
    expect(cli.run).not.toHaveBeenCalled();
  });

  it("GET /imports parses the list", async () => {
    cli.run.mockResolvedValue("shop\trunning\nold\tfailed\n");
    const res = await request(app.getHttpServer()).get("/imports").expect(200);
    expect(res.body).toEqual([
      { name: "shop", state: "running" },
      { name: "old", state: "failed" },
    ]);
    expect(cli.run).toHaveBeenCalledWith(["import-status"]);
  });

  it("GET /imports/:name returns the state and the log", async () => {
    cli.run.mockResolvedValue("state=done\ncopying data...\nimport finished\n");
    const res = await request(app.getHttpServer()).get("/imports/shop").expect(200).expect("Cache-Control", "no-store");
    expect(res.body).toEqual({ state: "done", log: "copying data...\nimport finished\n" });
    expect(cli.run).toHaveBeenCalledWith(["import-status", "shop"]);
  });

  it("DELETE /imports/:name clears the record", async () => {
    cli.run.mockResolvedValue("cleared\n");
    await request(app.getHttpServer()).delete("/imports/shop").expect(204);
    expect(cli.run).toHaveBeenCalledWith(["import-status", "shop", "--clear"]);
    await request(app.getHttpServer()).delete("/imports/Shop;").expect(400);
  });

  it("needs a session", async () => {
    await app.close();
    ({ app, cli } = await createTestApp(false));
    await request(app.getHttpServer()).post("/imports").send({ name: "shop", url: URL }).expect(401);
    expect(cli.run).not.toHaveBeenCalled();
  });
});
