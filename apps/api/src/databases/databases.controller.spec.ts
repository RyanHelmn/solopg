import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import { BadRequestException, type INestApplication } from "@nestjs/common";
import request from "supertest";
import { createTestApp } from "../testing/create-test-app.js";

const urlOutput = (db: string) =>
  `done\nDATABASE_URL=postgres://${db}:pw@10.0.0.1:6432/${db}\nDIRECT_URL=postgres://${db}:pw@10.0.0.1:5432/${db}\n`;

const urls = (db: string) => ({
  databaseUrl: `postgres://${db}:pw@10.0.0.1:6432/${db}`,
  directUrl: `postgres://${db}:pw@10.0.0.1:5432/${db}`,
});

describe("databases routes", () => {
  let app: INestApplication;
  let cli: Awaited<ReturnType<typeof createTestApp>>["cli"];

  beforeEach(async () => {
    ({ app, cli } = await createTestApp());
  });

  afterEach(() => app.close());

  it("GET /databases parses the list output", async () => {
    cli.run.mockResolvedValue("shop\tshop\t8 MB\tprivate\t-\tyes\t2026-12-01T10:00:00Z\nshop_dev\tshop_dev\t9 MB\texposed\tshop\tno\t-\n");
    const res = await request(app.getHttpServer()).get("/databases").expect(200);
    expect(res.body).toEqual([
      { name: "shop", owner: "shop", size: "8 MB", exposed: false, parent: null, registered: true, created: "2026-12-01T10:00:00Z" },
      { name: "shop_dev", owner: "shop_dev", size: "9 MB", exposed: true, parent: "shop", registered: false, created: null },
    ]);
    expect(cli.run).toHaveBeenCalledWith(["list"]);
  });

  it("POST /databases creates and returns both URLs", async () => {
    cli.run.mockResolvedValue(urlOutput("shop"));
    const res = await request(app.getHttpServer()).post("/databases").send({ name: "shop" }).expect(201).expect("Cache-Control", "no-store");
    expect(res.body).toEqual({ name: "shop", ...urls("shop") });
    expect(cli.run).toHaveBeenCalledWith(["create", "shop"]);
  });

  it("GET /databases/:name/urls returns the URLs", async () => {
    cli.run.mockResolvedValue(urlOutput("shop"));
    const res = await request(app.getHttpServer()).get("/databases/shop/urls").expect(200).expect("Cache-Control", "no-store");
    expect(res.body).toEqual(urls("shop"));
    expect(cli.run).toHaveBeenCalledWith(["url", "shop"]);
  });

  it("DELETE /databases/:name drops with --yes and returns 204", async () => {
    cli.run.mockResolvedValue("dropped\n");
    await request(app.getHttpServer()).delete("/databases/shop").expect(204);
    expect(cli.run).toHaveBeenCalledWith(["drop", "shop", "--yes"]);
  });

  it("POST /databases/:name/branches creates a branch, optionally exposed", async () => {
    cli.run.mockResolvedValue(urlOutput("shop_dev"));
    const plain = await request(app.getHttpServer()).post("/databases/shop/branches").send({ name: "dev" }).expect(201).expect("Cache-Control", "no-store");
    expect(plain.body).toEqual({ name: "shop_dev", ...urls("shop_dev") });
    expect(cli.run).toHaveBeenLastCalledWith(["branch", "shop", "dev", "--yes"]);

    await request(app.getHttpServer()).post("/databases/shop/branches").send({ name: "dev", expose: true }).expect(201);
    expect(cli.run).toHaveBeenLastCalledWith(["branch", "shop", "dev", "--expose", "--yes"]);
  });

  it("POST /databases/:name/branches/:branch/refresh re-copies", async () => {
    cli.run.mockResolvedValue(urlOutput("shop_dev"));
    const res = await request(app.getHttpServer()).post("/databases/shop/branches/dev/refresh").expect(201).expect("Cache-Control", "no-store");
    expect(res.body).toEqual({ name: "shop_dev", ...urls("shop_dev") });
    expect(cli.run).toHaveBeenCalledWith(["branch", "shop", "dev", "--refresh", "--yes"]);
  });

  it("POST and DELETE /databases/:name/expose return 204", async () => {
    cli.run.mockResolvedValue("ok\n");
    await request(app.getHttpServer()).post("/databases/shop/expose").expect(204);
    expect(cli.run).toHaveBeenLastCalledWith(["expose", "shop"]);
    await request(app.getHttpServer()).delete("/databases/shop/expose").expect(204);
    expect(cli.run).toHaveBeenLastCalledWith(["unexpose", "shop"]);
  });

  it("answers 400 with the CLI text when the CLI fails", async () => {
    cli.run.mockRejectedValue(new BadRequestException("database exists"));
    const res = await request(app.getHttpServer()).post("/databases").send({ name: "shop" }).expect(400);
    expect(res.body.message).toBe("database exists");
    expect(JSON.stringify(res.body)).not.toContain("stack");
  });

  it("rejects bad names with 400 before calling the CLI", async () => {
    const server = app.getHttpServer();
    await request(server).post("/databases").send({ name: "Shop" }).expect(400);
    await request(server).post("/databases").send({ name: "a".repeat(64) }).expect(400);
    await request(server).post("/databases").send({ name: "x; reboot" }).expect(400);
    await request(server).get("/databases/Bad-Name/urls").expect(400);
    await request(server).delete("/databases/1abc").expect(400);
    await request(server).post("/databases/shop/branches").send({ name: "Dev" }).expect(400);
    await request(server).post("/databases/shop/branches/--refresh/refresh").expect(400);
    await request(server).post("/databases/UP/expose").expect(400);
    expect(cli.run).not.toHaveBeenCalled();
  });

  it("rejects a branch whose combined name is too long", async () => {
    const db = "d".repeat(40);
    await request(app.getHttpServer()).post(`/databases/${db}/branches`).send({ name: "b".repeat(30) }).expect(400);
    expect(cli.run).not.toHaveBeenCalled();
  });

  it("rejects unknown body fields and a missing name", async () => {
    await request(app.getHttpServer()).post("/databases").send({ name: "shop", owner: "root" }).expect(400);
    await request(app.getHttpServer()).post("/databases").send({}).expect(400);
    expect(cli.run).not.toHaveBeenCalled();
  });

  it("GET /databases/:name/stats returns the parsed stats", async () => {
    const stats = { sizeBytes: 7654321, connections: 2, slowQueries: [{ query: "select $1", calls: 3, meanMs: 1.5, totalMs: 4.5 }] };
    cli.run.mockResolvedValue(`${JSON.stringify(stats)}\n`);
    const res = await request(app.getHttpServer()).get("/databases/shop/stats").expect(200).expect("Cache-Control", "no-store");
    expect(res.body).toEqual(stats);
    expect(cli.run).toHaveBeenCalledWith(["stats", "shop"]);
  });

  it("GET /databases/:name/extensions returns the parsed list", async () => {
    const list = [{ name: "pg_trgm", version: null, defaultVersion: "1.6", description: "trigrams", locked: false }];
    cli.run.mockResolvedValue(`${JSON.stringify(list)}\n`);
    const res = await request(app.getHttpServer()).get("/databases/shop/extensions").expect(200).expect("Cache-Control", "no-store");
    expect(res.body).toEqual(list);
    expect(cli.run).toHaveBeenCalledWith(["extension", "shop"]);
  });

  it("PUT and DELETE /databases/:name/extensions/:extension switch one on and off", async () => {
    cli.run.mockResolvedValue("extension pg_trgm is on in shop\n");
    await request(app.getHttpServer()).put("/databases/shop/extensions/pg_trgm").expect(204);
    expect(cli.run).toHaveBeenLastCalledWith(["extension", "shop", "on", "pg_trgm"]);
    await request(app.getHttpServer()).delete("/databases/shop/extensions/uuid-ossp").expect(204);
    expect(cli.run).toHaveBeenLastCalledWith(["extension", "shop", "off", "uuid-ossp"]);
  });

  it("refuses an extension name that is not a plain identifier before running anything", async () => {
    await request(app.getHttpServer()).put("/databases/shop/extensions/x%22%3Bdrop").expect(400);
    await request(app.getHttpServer()).delete("/databases/Shop/extensions/pg_trgm").expect(400);
    expect(cli.run).not.toHaveBeenCalled();
  });

  it("passes the CLI's reason through when an extension cannot be switched off", async () => {
    cli.run.mockRejectedValue(new BadRequestException("extension pg_trgm is still in use in shop"));
    const res = await request(app.getHttpServer()).delete("/databases/shop/extensions/pg_trgm").expect(400);
    expect(res.body.message).toBe("extension pg_trgm is still in use in shop");
  });

  it("POST /databases/:name/restore starts a restore of that one database in the background", async () => {
    cli.run.mockResolvedValue("restore of shop started\n");
    await request(app.getHttpServer()).post("/databases/shop/restore").send({ time: "2026-01-31 14:05:00" }).expect(204);
    expect(cli.run).toHaveBeenCalledWith(["restore-db", "shop", "--time", "2026-01-31 14:05:00", "--start"]);
  });

  it("POST /databases/:name/restore with replace asks for the database itself to be replaced", async () => {
    cli.run.mockResolvedValue("restore of shop started\n");
    await request(app.getHttpServer()).post("/databases/shop/restore").send({ time: "2026-01-31 14:05:00", replace: true }).expect(204);
    expect(cli.run).toHaveBeenCalledWith(["restore-db", "shop", "--time", "2026-01-31 14:05:00", "--start", "--replace", "--yes"]);
    await request(app.getHttpServer()).post("/databases/shop/restore").send({ time: "2026-01-31 14:05:00", replace: "--all" }).expect(400);
  });

  it("POST /databases/:name/restore refuses a bad time or name, so no option reaches the command", async () => {
    const server = app.getHttpServer();
    await request(server).post("/databases/shop/restore").send({ time: "--all" }).expect(400);
    await request(server).post("/databases/shop/restore").send({ time: "2026-01-31 14:05:00 --job" }).expect(400);
    await request(server).post("/databases/shop/restore").send({}).expect(400);
    await request(server).post("/databases/--all/restore").send({ time: "2026-01-31 14:05" }).expect(400);
    await request(server).post(`/databases/${"a".repeat(60)}/restore`).send({ time: "2026-01-31 14:05" }).expect(400);
    await request(server).get("/databases/--all/restore").expect(400);
    expect(cli.run).not.toHaveBeenCalled();
  });

  it("GET /databases/:name/restore returns the state and the log", async () => {
    cli.run.mockResolvedValue("state=done\nloading it into shop_restored\nrestore finished\n");
    const res = await request(app.getHttpServer()).get("/databases/shop/restore").expect(200).expect("Cache-Control", "no-store");
    expect(res.body).toEqual({ state: "done", log: "loading it into shop_restored\nrestore finished\n" });
    expect(cli.run).toHaveBeenCalledWith(["restore-db", "shop", "--status"]);
    cli.run.mockResolvedValue("state=none\n");
    expect((await request(app.getHttpServer()).get("/databases/shop/restore").expect(200)).body).toEqual({ state: "none", log: "" });
  });

  it("POST /databases/:name/password rotates without asking and returns the new URLs uncached", async () => {
    cli.run.mockResolvedValue(urlOutput("shop"));
    const res = await request(app.getHttpServer()).post("/databases/shop/password").expect(201).expect("Cache-Control", "no-store");
    expect(res.body).toEqual(urls("shop"));
    expect(cli.run).toHaveBeenCalledWith(["rotate", "shop", "--yes"]);
  });
});
