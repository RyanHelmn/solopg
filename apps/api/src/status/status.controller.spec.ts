import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import { BadRequestException, type INestApplication } from "@nestjs/common";
import request from "supertest";
import { createTestApp } from "../testing/create-test-app.js";

describe("GET /status", () => {
  let app: INestApplication;
  let cli: Awaited<ReturnType<typeof createTestApp>>["cli"];

  beforeEach(async () => {
    ({ app, cli } = await createTestApp());
  });

  afterEach(() => app.close());

  it("returns the key=value part and ignores the databases table", async () => {
    cli.run.mockResolvedValue(
      "pigsty=ok\npigsty_home=/root/pigsty\npostgres_port=5432\ndatabases:\n  shop=1\n  other  x=y\n",
    );
    const res = await request(app.getHttpServer()).get("/status").expect(200);
    expect(res.body).toEqual({ pigsty: "ok", pigsty_home: "/root/pigsty", postgres_port: "5432" });
    expect(cli.run).toHaveBeenCalledWith(["status"]);
  });

  it("answers 400 with the CLI text when status fails", async () => {
    cli.run.mockRejectedValue(new BadRequestException("not set up yet"));
    const res = await request(app.getHttpServer()).get("/status").expect(400);
    expect(res.body.message).toBe("not set up yet");
  });
});
