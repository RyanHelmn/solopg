import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { createTestApp } from "../testing/create-test-app.js";
import { UpdateService } from "./update.service.js";

describe("update routes", () => {
  let app: INestApplication;
  let cli: Awaited<ReturnType<typeof createTestApp>>["cli"];
  const fetchLatest = jest.fn<() => Promise<string>>();

  beforeEach(async () => {
    ({ app, cli } = await createTestApp());
    fetchLatest.mockReset();
    app.get(UpdateService).fetchLatest = fetchLatest;
  });

  afterEach(() => app.close());

  it("GET /update flags a newer release and asks GitHub once an hour", async () => {
    cli.run.mockResolvedValue("version=v0.1.0\nupdating=no\n");
    fetchLatest.mockResolvedValue("v0.2.0");
    const res = await request(app.getHttpServer()).get("/update").expect(200);
    expect(res.body).toEqual({ installed: "v0.1.0", latest: "v0.2.0", available: true, updating: false });
    await request(app.getHttpServer()).get("/update").expect(200);
    expect(fetchLatest).toHaveBeenCalledTimes(1);
    expect(cli.run).toHaveBeenCalledWith(["version"]);
  });

  it.each([
    ["v0.2.0", "the installed release is the latest"],
    ["", "there is no release"],
  ])("GET /update flags nothing when %s (%s)", async (latest) => {
    cli.run.mockResolvedValue("version=v0.2.0\nupdating=yes\n");
    fetchLatest.mockResolvedValue(latest);
    const res = await request(app.getHttpServer()).get("/update").expect(200);
    expect(res.body).toEqual({ installed: "v0.2.0", latest, available: false, updating: true });
  });

  it("GET /update flags nothing when GitHub cannot be reached", async () => {
    cli.run.mockResolvedValue("version=v0.1.0\nupdating=no\n");
    fetchLatest.mockRejectedValue(new Error("offline"));
    const res = await request(app.getHttpServer()).get("/update").expect(200);
    expect(res.body.available).toBe(false);
  });

  it("POST /update/check asks GitHub again inside the hour", async () => {
    cli.run.mockResolvedValue("version=v0.1.0\nupdating=no\n");
    fetchLatest.mockResolvedValueOnce("v0.1.0").mockResolvedValueOnce("v0.2.0");
    await request(app.getHttpServer()).get("/update").expect(200);
    const res = await request(app.getHttpServer()).post("/update/check").expect(200);
    expect(res.body).toEqual({ installed: "v0.1.0", latest: "v0.2.0", available: true, updating: false });
  });

  it("POST /update/check says so when GitHub cannot be reached", async () => {
    cli.run.mockResolvedValue("version=v0.1.0\nupdating=no\n");
    fetchLatest.mockRejectedValue(new Error("offline"));
    const res = await request(app.getHttpServer()).post("/update/check").expect(503);
    expect(res.body.message).toBe("Could not reach GitHub to check for a new release.");
  });

  it("POST /update starts the update", async () => {
    cli.run.mockResolvedValue("");
    await request(app.getHttpServer()).post("/update").expect(204);
    expect(cli.run).toHaveBeenCalledWith(["update-start"]);
  });
});
