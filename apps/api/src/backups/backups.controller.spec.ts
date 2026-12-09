import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { ENV, type Env } from "../startup/env.js";
import { createTestApp } from "../testing/create-test-app.js";

const info = JSON.stringify([
  {
    cipher: "aes-256-cbc",
    status: { code: 0, message: "ok" },
    backup: [
      { label: "A", type: "full", error: false, timestamp: { start: 10, stop: 20 }, info: { size: 100, repository: { delta: 30, size: 30 } } },
      { label: "B", type: "incr", error: true, timestamp: { start: 30, stop: 40 }, info: { size: 100, repository: { delta: 5, size: 35 } } },
    ],
  },
]);
const output = `METHOD=solopg\nS3_ENDPOINT=acct.r2.example.com\nS3_REGION=auto\nS3_BUCKET=my-backups\nS3_PATH=pgbackrest\nS3_KEY=AKIA123\nRETENTION_DAYS=14\nS3_KEY_SECRET=set\nschedule\t00 01 * * 0 /pg/bin/pg-backup full\nschedule\t00 01 * * 1-6 /pg/bin/pg-backup incr\njob=done\ninfo=${info}\n`;

const parsed = {
  method: "s3",
  s3: { endpoint: "acct.r2.example.com", region: "auto", bucket: "my-backups", path: "pgbackrest", key: "AKIA123", secret: true, retentionDays: 14 },
  schedule: ["00 01 * * 0 /pg/bin/pg-backup full", "00 01 * * 1-6 /pg/bin/pg-backup incr"],
  job: "done",
  repository: { ok: true, message: "ok", encrypted: true },
  backups: [
    { label: "B", type: "incr", started: 30, finished: 40, size: 100, repoSize: 5, ok: false },
    { label: "A", type: "full", started: 10, finished: 20, size: 100, repoSize: 30, ok: true },
  ],
};

const body = { endpoint: "acct.r2.example.com", region: "auto", bucket: "my-backups", path: "pgbackrest", key: "AKIA123", retentionDays: 14 };

describe("backups routes", () => {
  let app: INestApplication;
  let cli: Awaited<ReturnType<typeof createTestApp>>["cli"];

  beforeEach(async () => {
    ({ app, cli } = await createTestApp());
    cli.run.mockResolvedValue(output);
  });

  afterEach(() => app.close());

  it("GET /backups returns the settings without the secret, the schedule and the backups newest first", async () => {
    const res = await request(app.getHttpServer()).get("/backups").expect(200).expect("Cache-Control", "no-store");
    expect(res.body).toEqual(parsed);
    expect(cli.run).toHaveBeenCalledWith(["backup"]);
  });

  it("GET /backups copes with a local server whose pgBackRest gives no answer", async () => {
    cli.run.mockResolvedValue("METHOD=local\nS3_PATH=pgbackrest\nRETENTION_DAYS=14\nS3_KEY_SECRET=\njob=none\ninfo=\n");
    const res = await request(app.getHttpServer()).get("/backups").expect(200);
    expect(res.body).toMatchObject({
      method: "local",
      schedule: [],
      job: "none",
      repository: { ok: false, message: "pgBackRest did not answer", encrypted: false },
      backups: [],
    });
  });

  it("PUT /backups/s3 sends the values on standard input, leaves an untouched secret out and shows a new passphrase once", async () => {
    cli.run.mockResolvedValueOnce("backups now go to the bucket\npassphrase=abc123\nstore that passphrase\n");
    const res = await request(app.getHttpServer()).put("/backups/s3").send(body).expect(200).expect("Cache-Control", "no-store");
    expect(res.body).toEqual({ ...parsed, passphraseCreated: true, passphrase: "abc123" });
    expect(cli.run).toHaveBeenCalledWith(
      ["backup", "s3"],
      "S3_ENDPOINT=acct.r2.example.com\nS3_REGION=auto\nS3_BUCKET=my-backups\nS3_PATH=pgbackrest\nS3_KEY=AKIA123\nRETENTION_DAYS=14\n",
    );
  });

  it("PUT /backups/s3 passes a new secret and reports no passphrase on a later save", async () => {
    const res = await request(app.getHttpServer()).put("/backups/s3").send({ ...body, secret: "se/cr+et=" }).expect(200);
    expect(res.body).toMatchObject({ passphraseCreated: false, passphrase: null });
    expect(cli.run.mock.calls[0][1]).toContain("S3_KEY_SECRET=se/cr+et=\n");
  });

  it("PUT /backups/s3 keeps a new passphrase off a plain HTTP dashboard but not off the SSH tunnel", async () => {
    const env = app.get<Env>(ENV);
    env.webOrigin = "http://203.0.113.7";
    cli.run.mockResolvedValueOnce("passphrase=abc123\n");
    const plain = await request(app.getHttpServer()).put("/backups/s3").set("Origin", env.webOrigin).send(body).expect(200);
    expect(plain.body).toMatchObject({ passphraseCreated: true, passphrase: null });
    expect(JSON.stringify(plain.body)).not.toContain("abc123");
    env.webOrigin = "http://localhost:4401";
    cli.run.mockResolvedValueOnce("passphrase=abc123\n");
    const tunnel = await request(app.getHttpServer()).put("/backups/s3").set("Origin", env.webOrigin).send(body).expect(200);
    expect(tunnel.body).toMatchObject({ passphraseCreated: true, passphrase: "abc123" });
  });

  it("PUT /backups/s3 refuses a value that would add a line, a quote, a number out of range or an unknown field", async () => {
    await request(app.getHttpServer()).put("/backups/s3").send({ ...body, bucket: "my-backups\nCIPHER_PASS=x" }).expect(400);
    await request(app.getHttpServer()).put("/backups/s3").send({ ...body, secret: "a'b" }).expect(400);
    await request(app.getHttpServer()).put("/backups/s3").send({ ...body, endpoint: "https://acct.r2.example.com" }).expect(400);
    await request(app.getHttpServer()).put("/backups/s3").send({ ...body, retentionDays: 0 }).expect(400);
    await request(app.getHttpServer()).put("/backups/s3").send({ ...body, passphrase: "mine" }).expect(400);
    expect(cli.run).not.toHaveBeenCalled();
  });

  it("POST /backups/now starts a backup and GET /backups/log returns its log", async () => {
    await request(app.getHttpServer()).post("/backups/now").expect(204);
    expect(cli.run).toHaveBeenCalledWith(["backup", "now"]);
    cli.run.mockResolvedValueOnce("[BEGIN] pgbackrest full\n");
    const res = await request(app.getHttpServer()).get("/backups/log").expect(200);
    expect(res.body).toEqual({ log: "[BEGIN] pgbackrest full\n" });
    expect(cli.run).toHaveBeenLastCalledWith(["backup", "log"]);
  });

  it("needs a session", async () => {
    await app.close();
    ({ app, cli } = await createTestApp(false));
    await request(app.getHttpServer()).get("/backups").expect(401);
    await request(app.getHttpServer()).put("/backups/s3").send(body).expect(401);
    await request(app.getHttpServer()).post("/backups/now").expect(401);
    await request(app.getHttpServer()).get("/backups/log").expect(401);
    expect(cli.run).not.toHaveBeenCalled();
  });
});
