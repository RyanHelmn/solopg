import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "@jest/globals";
import { loadEnv } from "./env.js";
import { parseConf, readListenAddress, readWebPort } from "./solopg-conf.js";

function confFile(text: string) {
  const path = join(mkdtempSync(join(tmpdir(), "solopg-conf-")), "solopg.conf");
  writeFileSync(path, text);
  return path;
}

describe("readListenAddress", () => {
  it("reads host and port without executing the file", () => {
    const path = confFile("PIGSTY_HOME=/root/pigsty\nPRIVATE_HOST=10.0.0.5\nAPI_PORT=4400\nPUBLIC_HOST=$(touch /nope)\n");
    expect(readListenAddress(path)).toEqual({ host: "10.0.0.5", port: 4400 });
  });

  it("fails clearly when API_PORT or PRIVATE_HOST is missing or the file is absent", () => {
    expect(() => readListenAddress(confFile("PRIVATE_HOST=10.0.0.5\n"))).toThrow("API_PORT is missing or invalid");
    expect(() => readListenAddress(confFile("PRIVATE_HOST=10.0.0.5\nAPI_PORT=abc\n"))).toThrow("API_PORT");
    expect(() => readListenAddress(confFile("API_PORT=4400\n"))).toThrow("PRIVATE_HOST is missing");
    expect(() => readListenAddress("/nonexistent/solopg.conf")).toThrow("cannot read");
  });
});

describe("parseConf", () => {
  it("strips quotes and ignores other lines", () => {
    expect(parseConf('# note\nA="x y"\nB=\nnot a setting\n')).toEqual({ A: "x y", B: "" });
  });
});

describe("loadEnv", () => {
  const good = {
    DATABASE_URL: "postgres://u:p@h:5432/solopg?schema=api",
    BETTER_AUTH_SECRET: "s".repeat(32),
    BETTER_AUTH_URL: "http://10.0.0.5:4400",
    WEB_ORIGIN: "https://dash.example.test",
  };

  it("accepts a complete environment", () => {
    expect(loadEnv(good)).toEqual({
      databaseUrl: good.DATABASE_URL,
      secret: good.BETTER_AUTH_SECRET,
      baseUrl: good.BETTER_AUTH_URL,
      webOrigin: good.WEB_ORIGIN,
    });
  });

  it("refuses a missing or short secret", () => {
    expect(() => loadEnv({ ...good, BETTER_AUTH_SECRET: undefined })).toThrow("BETTER_AUTH_SECRET");
    expect(() => loadEnv({ ...good, BETTER_AUTH_SECRET: "short" })).toThrow("at least 32");
  });

  it("requires DATABASE_URL", () => {
    expect(() => loadEnv({ ...good, DATABASE_URL: "" })).toThrow("DATABASE_URL");
  });

  it("derives the origin and base URL from WEB_PORT in the conf file", () => {
    const conf = confFile("WEB_PORT=4401\n");
    const env = loadEnv({ ...good, WEB_ORIGIN: undefined, BETTER_AUTH_URL: undefined }, conf);
    expect(env.webOrigin).toBe("http://localhost:4401");
    expect(env.baseUrl).toBe("http://localhost:4401");
  });

  it("lets an env variable override one derived value", () => {
    const env = loadEnv({ ...good, BETTER_AUTH_URL: undefined }, confFile("WEB_PORT=4401\n"));
    expect(env.webOrigin).toBe(good.WEB_ORIGIN);
    expect(env.baseUrl).toBe("http://localhost:4401");
  });

  it("fails when WEB_PORT is needed but missing, invalid or the file is unreadable", () => {
    const partial = { ...good, WEB_ORIGIN: undefined };
    expect(() => loadEnv(partial, confFile("API_PORT=4400\n"))).toThrow("WEB_PORT is missing or invalid");
    expect(() => loadEnv(partial, confFile("WEB_PORT=70000\n"))).toThrow("WEB_PORT");
    expect(() => loadEnv(partial, "/nonexistent/solopg.conf")).toThrow("solopg init");
  });

  it("does not read the conf file when both variables are set", () => {
    expect(() => readWebPort("/nonexistent/solopg.conf")).toThrow("cannot read");
    expect(loadEnv(good, "/nonexistent/solopg.conf").webOrigin).toBe(good.WEB_ORIGIN);
  });
});
