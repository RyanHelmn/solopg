import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "@jest/globals";
import { loadEnv } from "./env.js";
import { parseConf, readApiPort } from "./solopg-conf.js";

function confFile(text: string) {
  const path = join(mkdtempSync(join(tmpdir(), "solopg-conf-")), "solopg.conf");
  writeFileSync(path, text);
  return path;
}

describe("readApiPort", () => {
  it("reads the port without executing the file", () => {
    const path = confFile("PIGSTY_HOME=/root/pigsty\nPRIVATE_HOST=10.0.0.5\nAPI_PORT=4400\nPUBLIC_HOST=$(touch /nope)\n");
    expect(readApiPort(path)).toBe(4400);
  });

  it("fails clearly when API_PORT is missing or invalid or the file is absent", () => {
    expect(() => readApiPort(confFile("PRIVATE_HOST=10.0.0.5\n"))).toThrow("API_PORT is missing or invalid");
    expect(() => readApiPort(confFile("API_PORT=abc\n"))).toThrow("API_PORT");
    expect(() => readApiPort("/nonexistent/solopg.conf")).toThrow("cannot read");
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
  };
  const conf = confFile("WEB_PORT=4401\n");

  it("takes the origin and base URL from WEB_PORT in the conf file", () => {
    expect(loadEnv(good, conf)).toEqual({
      databaseUrl: good.DATABASE_URL,
      secret: good.BETTER_AUTH_SECRET,
      baseUrl: "http://localhost:4401",
      webOrigin: "http://localhost:4401",
      setupCode: "",
    });
  });

  it("uses https and the dashboard host when DASHBOARD_HOST is set, and reads SETUP_CODE", () => {
    const hosted = confFile("WEB_PORT=4401\nDASHBOARD_HOST=dash.example.com\n");
    expect(loadEnv({ ...good, SETUP_CODE: "abc" }, hosted)).toMatchObject({
      baseUrl: "https://dash.example.com",
      webOrigin: "https://dash.example.com",
      setupCode: "abc",
    });
  });

  it("lowercases the dashboard host", () => {
    const hosted = confFile("WEB_PORT=4401\nDASHBOARD_HOST=Dash.Example.COM\n");
    expect(loadEnv(good, hosted).webOrigin).toBe("https://dash.example.com");
  });

  it("uses plain http when DASHBOARD_HOST is an IP address", () => {
    expect(loadEnv(good, confFile("WEB_PORT=4401\nDASHBOARD_HOST=203.0.113.7\n")).webOrigin).toBe("http://203.0.113.7");
  });

  it("treats an empty DASHBOARD_HOST as local and rejects a host that is not a plain hostname", () => {
    expect(loadEnv(good, confFile("WEB_PORT=4401\nDASHBOARD_HOST=\n")).webOrigin).toBe("http://localhost:4401");
    for (const host of ["https://dash.example.com", "dash.example.com/x", "a b", "dash.example.com:8443"]) {
      expect(() => loadEnv(good, confFile(`WEB_PORT=4401\nDASHBOARD_HOST=${host}\n`))).toThrow("DASHBOARD_HOST");
    }
  });

  it("refuses a missing or short secret", () => {
    expect(() => loadEnv({ ...good, BETTER_AUTH_SECRET: undefined }, conf)).toThrow("BETTER_AUTH_SECRET");
    expect(() => loadEnv({ ...good, BETTER_AUTH_SECRET: "short" }, conf)).toThrow("at least 32");
  });

  it("requires DATABASE_URL", () => {
    expect(() => loadEnv({ ...good, DATABASE_URL: "" }, conf)).toThrow("DATABASE_URL");
  });

  it("fails when WEB_PORT is missing, invalid or the file is unreadable", () => {
    expect(() => loadEnv(good, confFile("API_PORT=4400\n"))).toThrow("WEB_PORT is missing or invalid");
    expect(() => loadEnv(good, confFile("WEB_PORT=70000\n"))).toThrow("WEB_PORT");
    expect(() => loadEnv(good, "/nonexistent/solopg.conf")).toThrow("solopg init");
  });
});
