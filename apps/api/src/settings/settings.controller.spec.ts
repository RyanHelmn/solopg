import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { createTestApp } from "../testing/create-test-app.js";

const file = "PIGSTY_HOME=/root/pigsty\nCLUSTER=pg-meta\nAPI_PORT=4400\n";

describe("config routes", () => {
  let app: INestApplication;
  let cli: Awaited<ReturnType<typeof createTestApp>>["cli"];

  beforeEach(async () => {
    ({ app, cli } = await createTestApp());
  });

  afterEach(() => app.close());

  it("GET /config returns the settings as an object", async () => {
    cli.run.mockResolvedValue(file);
    const res = await request(app.getHttpServer()).get("/config").expect(200);
    expect(res.body).toEqual({ PIGSTY_HOME: "/root/pigsty", CLUSTER: "pg-meta", API_PORT: "4400" });
    expect(cli.run).toHaveBeenCalledWith(["config"]);
  });

  it("PATCH /config sets a key and returns the new settings", async () => {
    cli.run.mockResolvedValue("CLUSTER=pg-new\nAPI_PORT=4400\n");
    const res = await request(app.getHttpServer()).patch("/config").send({ key: "CLUSTER", value: "pg-new" }).expect(200);
    expect(res.body).toEqual({ CLUSTER: "pg-new", API_PORT: "4400" });
    expect(cli.run).toHaveBeenCalledWith(["config", "set", "CLUSTER", "pg-new"]);
  });

  it("allows clearing a value", async () => {
    cli.run.mockResolvedValue("PUBLIC_HOST=\n");
    await request(app.getHttpServer()).patch("/config").send({ key: "PUBLIC_HOST", value: "" }).expect(200);
    expect(cli.run).toHaveBeenCalledWith(["config", "set", "PUBLIC_HOST", ""]);
  });

  it("refuses PIGSTY_HOME with 403", async () => {
    const res = await request(app.getHttpServer())
      .patch("/config")
      .send({ key: "PIGSTY_HOME", value: "/tmp/x" })
      .expect(403);
    expect(res.body.message).toBe("PIGSTY_HOME can only be changed with the solopg command on the server");
    expect(cli.run).not.toHaveBeenCalled();
  });

  it.each(["PG_PORT", "POOLER_PORT"])("refuses %s with 403", async (key) => {
    const res = await request(app.getHttpServer()).patch("/config").send({ key, value: "5555" }).expect(403);
    expect(res.body.message).toBe(
      `${key} is read from Pigsty and cannot be changed here. If the port changed in Pigsty, run 'solopg config set ${key} <port>' on the server`,
    );
    expect(cli.run).not.toHaveBeenCalled();
  });

  it("rejects malformed keys, values and extra fields with 400", async () => {
    const server = app.getHttpServer();
    await request(server).patch("/config").send({ key: "cluster", value: "x" }).expect(400);
    await request(server).patch("/config").send({ key: "CLUSTER", value: "a b" }).expect(400);
    await request(server).patch("/config").send({ key: "CLUSTER", value: "$(reboot)" }).expect(400);
    await request(server).patch("/config").send({ key: "CLUSTER", value: "x", extra: 1 }).expect(400);
    expect(cli.run).not.toHaveBeenCalled();
  });
});
