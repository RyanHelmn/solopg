import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { createTestApp } from "../testing/create-test-app.js";

const output =
  "ALERT_WEBHOOK=set\nSMTP_URL=smtps://smtp.example.com:465\nSMTP_USER=mailer\nSMTP_PASSWORD=\nMAIL_FROM=a@example.com\nMAIL_TO=b@example.com\nDISK_PERCENT=85\nBACKUP_HOURS=36\nCERT_DAYS=14\ncheck\tdisk\tok\t20% full\ncheck\tbackup\tfail\tno successful backup was found\n";

const parsed = {
  webhook: true,
  smtpUrl: "smtps://smtp.example.com:465",
  smtpUser: "mailer",
  smtpPassword: false,
  mailFrom: "a@example.com",
  mailTo: "b@example.com",
  diskPercent: 85,
  backupHours: 36,
  certDays: 14,
  checks: [
    { name: "disk", ok: true, detail: "20% full" },
    { name: "backup", ok: false, detail: "no successful backup was found" },
  ],
};

const body = { smtpUrl: "", smtpUser: "", mailFrom: "", mailTo: "", diskPercent: 90, backupHours: 36, certDays: 14 };

describe("alerts routes", () => {
  let app: INestApplication;
  let cli: Awaited<ReturnType<typeof createTestApp>>["cli"];

  beforeEach(async () => {
    ({ app, cli } = await createTestApp());
    cli.run.mockResolvedValue(output);
  });

  afterEach(() => app.close());

  it("GET /alerts returns the settings with secrets as booleans, and the checks", async () => {
    const res = await request(app.getHttpServer()).get("/alerts").expect(200).expect("Cache-Control", "no-store");
    expect(res.body).toEqual(parsed);
    expect(cli.run).toHaveBeenCalledWith(["alerts"]);
  });

  it("PUT /alerts sends the values on standard input and leaves untouched secrets out", async () => {
    const res = await request(app.getHttpServer()).put("/alerts").send(body).expect(200);
    expect(res.body).toEqual(parsed);
    expect(cli.run).toHaveBeenCalledWith(
      ["alerts", "set"],
      "SMTP_URL=\nSMTP_USER=\nMAIL_FROM=\nMAIL_TO=\nDISK_PERCENT=90\nBACKUP_HOURS=36\nCERT_DAYS=14\n",
    );
  });

  it("PUT /alerts passes a new or cleared secret", async () => {
    await request(app.getHttpServer())
      .put("/alerts")
      .send({ ...body, webhook: "https://hooks.example.com/x", smtpPassword: "" })
      .expect(200);
    expect(cli.run.mock.calls[0][1]).toContain("ALERT_WEBHOOK=https://hooks.example.com/x\nSMTP_PASSWORD=\n");
  });

  it("PUT /alerts refuses a value that would add a line, a number out of range or an unknown field", async () => {
    await request(app.getHttpServer()).put("/alerts").send({ ...body, smtpUser: "a\nALERT_WEBHOOK=https://evil.example" }).expect(400);
    await request(app.getHttpServer()).put("/alerts").send({ ...body, diskPercent: 10 }).expect(400);
    await request(app.getHttpServer()).put("/alerts").send({ ...body, PIGSTY_HOME: "/tmp" }).expect(400);
    expect(cli.run).not.toHaveBeenCalled();
  });

  it("POST /alerts/test sends a test", async () => {
    await request(app.getHttpServer()).post("/alerts/test").expect(204);
    expect(cli.run).toHaveBeenCalledWith(["alerts", "test"]);
  });

  it("needs a session", async () => {
    await app.close();
    ({ app, cli } = await createTestApp(false));
    await request(app.getHttpServer()).get("/alerts").expect(401);
    await request(app.getHttpServer()).put("/alerts").send(body).expect(401);
    expect(cli.run).not.toHaveBeenCalled();
  });
});
