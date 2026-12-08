import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { createTestApp } from "../testing/create-test-app.js";
import { SettingsService } from "./settings.service.js";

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

  it.each([
    [["127.0.0.1"], true],
    [["203.0.113.9"], false],
  ])("GET /config/public-dns says whether %j is this server", async (addresses, pointsHere) => {
    cli.run.mockResolvedValue("PUBLIC_HOST=db.example.test\n");
    app.get(SettingsService).resolve4 = async () => addresses;
    const res = await request(app.getHttpServer()).get("/config/public-dns").expect(200);
    expect(res.body).toEqual({ host: "db.example.test", addresses, pointsHere });
  });

  it("GET /config/public-dns reports no addresses when the lookup fails", async () => {
    cli.run.mockResolvedValue("PUBLIC_HOST=db.example.test\n");
    app.get(SettingsService).resolve4 = async () => Promise.reject(new Error("ENOTFOUND"));
    const res = await request(app.getHttpServer()).get("/config/public-dns").expect(200);
    expect(res.body).toEqual({ host: "db.example.test", addresses: [], pointsHere: false });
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

  it.each(["DASHBOARD_HOST", "DASHBOARD_EMAIL"])("refuses %s with 403", async (key) => {
    const res = await request(app.getHttpServer()).patch("/config").send({ key, value: "x.example.com" }).expect(403);
    expect(res.body.message).toBe(
      `${key} is set on the server: run 'solopg config set ${key} <value>' then 'solopg setup-dashboard'`,
    );
    expect(cli.run).not.toHaveBeenCalled();
  });

  it("refuses WEB_PORT with 403 while the dashboard has a public hostname", async () => {
    cli.run.mockResolvedValue("WEB_PORT=4401\nDASHBOARD_HOST=dash.example.com\n");
    const res = await request(app.getHttpServer()).patch("/config").send({ key: "WEB_PORT", value: "4500" }).expect(403);
    expect(res.body.message).toBe(
      "The dashboard port cannot be changed here while the dashboard has a public hostname. Run 'solopg config set WEB_PORT <port>' then 'solopg setup-dashboard' on the server",
    );
    expect(cli.run).not.toHaveBeenCalledWith(["config", "set", "WEB_PORT", "4500"]);
  });

  it("allows WEB_PORT when DASHBOARD_HOST is empty", async () => {
    cli.run.mockResolvedValueOnce("WEB_PORT=4401\nDASHBOARD_HOST=\n").mockResolvedValueOnce("WEB_PORT=4500\n");
    await request(app.getHttpServer()).patch("/config").send({ key: "WEB_PORT", value: "4500" }).expect(200);
    expect(cli.run).toHaveBeenCalledWith(["config", "set", "WEB_PORT", "4500"]);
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
