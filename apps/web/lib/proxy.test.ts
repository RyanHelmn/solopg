// @vitest-environment node
import { mkdtemp, writeFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getApiTarget, parseConf, readApiTarget } from "./conf";
import { mapPath, proxyRequest } from "./proxy";

describe("parseConf", () => {
  it("reads KEY=value lines and strips quotes", () => {
    expect(parseConf('PRIVATE_HOST=10.0.0.5\nAPI_PORT="8080"\nnot a line\n')).toEqual({
      PRIVATE_HOST: "10.0.0.5",
      API_PORT: "8080",
    });
  });

  it("does not interpret shell syntax", () => {
    expect(parseConf("PRIVATE_HOST=$(echo evil)").PRIVATE_HOST).toBe("$(echo evil)");
  });
});

describe("mapPath", () => {
  it("keeps auth paths under /api/auth", () => {
    expect(mapPath(["auth", "x"])).toBe("/api/auth/x");
  });

  it("strips the /api prefix from other paths", () => {
    expect(mapPath(["databases"])).toBe("/databases");
    expect(mapPath(["databases", "app", "urls"])).toBe("/databases/app/urls");
  });

  it.each([[["", "evil.example", "x"]], [["..", "x"]], [["a/b"]], [[]]])("refuses %j", (segments) => {
    expect(mapPath(segments)).toBeNull();
  });
});

const local = (url: string) => new Request(url, { headers: { host: "127.0.0.1:4401" } });

describe("proxyRequest", () => {
  let upstream: Server;
  let confPath: string;
  const seen: { url?: string; host?: string; method?: string; origin?: string; headers?: Record<string, string | string[] | undefined>; body: string }[] = [];

  beforeAll(async () => {
    upstream = createServer((req, res) => {
      let body = "";
      req.on("data", (chunk) => (body += chunk));
      req.on("end", () => {
        seen.push({ url: req.url, host: req.headers.host, method: req.method, origin: req.headers.origin, headers: req.headers, body });
        res.setHeader("set-cookie", ["a=1", "b=2"]);
        res.setHeader("content-type", "application/json");
        res.end('{"ok":true}');
      });
    });
    await new Promise<void>((resolve) => upstream.listen(0, "127.0.0.1", resolve));
    const { port } = upstream.address() as AddressInfo;
    confPath = join(await mkdtemp(join(tmpdir(), "solopg-web-")), "solopg.conf");
    await writeFile(confPath, `PRIVATE_HOST=127.0.0.1\nAPI_PORT=${port}\nDASHBOARD_HOST=Dash.Example.test\n`);
  });

  afterAll(() => {
    upstream.close();
  });

  it("returns 502 when the conf file is missing", async () => {
    const res = await proxyRequest(new Request("http://localhost/api/status", { headers: { host: "localhost:4400" } }), ["status"], "/nonexistent/solopg.conf");
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ message: "Solopg is not set up on this server." });
  });

  it("returns no target when keys are missing", async () => {
    const path = join(await mkdtemp(join(tmpdir(), "solopg-web-")), "solopg.conf");
    await writeFile(path, "PRIVATE_HOST=10.0.0.1\n");
    expect(await readApiTarget(path)).toBeNull();
  });

  it("forwards to loopback on the port from the conf only", async () => {
    const res = await proxyRequest(
      new Request("http://localhost/api/databases?x=1", {
        method: "POST",
        headers: { origin: "http://localhost:3000", "content-type": "application/json", host: "localhost:4400" },
        body: '{"name":"app"}',
        duplex: "half",
      } as RequestInit),
      ["databases"],
      confPath,
    );
    expect(res.status).toBe(200);
    expect(res.headers.getSetCookie()).toEqual(["a=1", "b=2"]);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(seen.at(-1)).toMatchObject({
      url: "/databases?x=1",
      method: "POST",
      origin: "http://localhost:3000",
      body: '{"name":"app"}',
    });
    expect(seen.at(-1)?.host).toMatch(/^127\.0\.0\.1:/);
  });

  it.each(["evil.example", "evil.example:4400", "localhost.evil.example", "", "10.0.0.5:4400"])(
    "refuses host %j with 403 before reaching the API",
    async (host) => {
      const before = seen.length;
      const headers: Record<string, string> = host ? { host } : {};
      const res = await proxyRequest(new Request("http://localhost/api/databases", { headers }), ["databases"], confPath);
      expect(res.status).toBe(403);
      expect(seen.length).toBe(before);
    },
  );

  it.each(["localhost", "localhost:5555", "127.0.0.1:4401", "[::1]:4401"])("accepts host %s", async (host) => {
    const res = await proxyRequest(new Request("http://localhost/api/databases", { headers: { host } }), ["databases"], confPath);
    expect(res.status).toBe(200);
  });

  it.each(["dash.example.test", "DASH.example.test:443"])("accepts the dashboard host %s", async (host) => {
    const res = await proxyRequest(new Request("http://localhost/api/databases", { headers: { host } }), ["databases"], confPath);
    expect(res.status).toBe(200);
  });

  it.each(["dash.example.test:8080", "x.dash.example.test", "dash.example.test.evil.test"])("refuses near-miss host %s", async (host) => {
    const res = await proxyRequest(new Request("http://localhost/api/databases", { headers: { host } }), ["databases"], confPath);
    expect(res.status).toBe(403);
  });

  it("forwards the setup code", async () => {
    await proxyRequest(new Request("http://localhost/api/auth/sign-up/email", { headers: { host: "localhost", "x-setup-code": "abc123" } }), ["auth", "sign-up", "email"], confPath);
    expect(seen.at(-1)?.headers?.["x-setup-code"]).toBe("abc123");
  });

  it("sets x-forwarded-for from x-real-ip on the dashboard host only", async () => {
    const send = (host: string, extra: Record<string, string>) =>
      proxyRequest(new Request("http://localhost/api/databases", { headers: { host, ...extra } }), ["databases"], confPath);
    await send("dash.example.test", { "x-real-ip": "203.0.113.9", "x-forwarded-for": "1.2.3.4" });
    expect(seen.at(-1)?.headers?.["x-forwarded-for"]).toBe("203.0.113.9");
    await send("dash.example.test", { "x-forwarded-for": "1.2.3.4" });
    expect(seen.at(-1)?.headers?.["x-forwarded-for"]).toBeUndefined();
    await send("localhost", { "x-real-ip": "203.0.113.9", "x-forwarded-for": "1.2.3.4" });
    expect(seen.at(-1)?.headers?.["x-forwarded-for"]).toBeUndefined();
  });

  it("answers 502 when the API is unreachable", async () => {
    const path = join(await mkdtemp(join(tmpdir(), "solopg-web-")), "solopg.conf");
    await writeFile(path, "PRIVATE_HOST=127.0.0.1\nAPI_PORT=1\n");
    const res = await proxyRequest(local("http://localhost/api/databases"), ["databases"], path);
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ message: "The Solopg API is not reachable." });
  });

  it("reads the conf once and ignores later changes", async () => {
    const path = join(await mkdtemp(join(tmpdir(), "solopg-web-")), "solopg.conf");
    expect(await getApiTarget(path)).toBeNull();
    await writeFile(path, "PRIVATE_HOST=10.0.0.1\nAPI_PORT=8080\n");
    expect(await getApiTarget(path)).toEqual({ host: "127.0.0.1", port: 8080, dashboardHost: "" });
    await writeFile(path, "PRIVATE_HOST=10.0.0.2\nAPI_PORT=9090\n");
    expect(await getApiTarget(path)).toEqual({ host: "127.0.0.1", port: 8080, dashboardHost: "" });
  });

  it("cannot be steered to another host by a crafted path", async () => {
    const before = seen.length;
    const res = await proxyRequest(local("http://localhost/api//evil.example/x"), ["", "evil.example", "x"], confPath);
    expect(res.status).toBe(404);
    expect(seen.length).toBe(before);
  });

  it("encodes a hostile segment as a plain path", async () => {
    await proxyRequest(local("http://localhost/api/x"), ["@evil.example:80"], confPath);
    expect(seen.at(-1)?.url).toBe("/%40evil.example%3A80");
    expect(seen.at(-1)?.host).toMatch(/^127\.0\.0\.1:/);
  });
});
