import { request } from "node:http";
import { Readable, pipeline } from "node:stream";
import type { ReadableStream as NodeReadableStream } from "node:stream/web";
import { CONF_PATH, getApiTarget } from "@/lib/conf";

const FORWARDED_REQUEST_HEADERS = ["cookie", "content-type", "accept", "origin", "user-agent", "x-setup-code"];
const NO_BODY_STATUSES = [204, 205, 304];
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

export function mapPath(segments: string[]): string | null {
  if (segments.length === 0) return null;
  if (segments.some((s) => s === "" || s === "." || s === ".." || /[/\\]/.test(s))) return null;
  const path = segments.map(encodeURIComponent).join("/");
  return segments[0] === "auth" ? `/api/${path}` : `/${path}`;
}

function json(status: number, message: string) {
  return Response.json({ message }, { status, headers: { "cache-control": "no-store" } });
}

export async function proxyRequest(
  req: Request,
  segments: string[],
  confPath = CONF_PATH,
): Promise<Response> {
  const host = (req.headers.get("host") ?? "").toLowerCase();
  const target = await getApiTarget(confPath);
  const onDashboardHost = !!target?.dashboardHost && (host === target.dashboardHost || host === `${target.dashboardHost}:443`);
  if (!onDashboardHost && !LOCAL_HOST.test(host)) return json(403, "Forbidden.");
  if (!target) return json(502, "Solopg is not set up on this server.");
  const path = mapPath(segments);
  if (!path) return json(404, "Not found.");

  const headers: Record<string, string> = {};
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const value = req.headers.get(name);
    if (value) headers[name] = value;
  }
  const clientIp = req.headers.get("x-real-ip");
  if (onDashboardHost && clientIp) headers["x-forwarded-for"] = clientIp;

  return new Promise<Response>((resolve) => {
    const upstream = request(
      {
        host: target.host,
        port: target.port,
        method: req.method,
        path: path + new URL(req.url).search,
        headers,
        timeout: 0,
      },
      (res) => {
        const out = new Headers();
        for (const name of ["content-type", "cache-control"]) {
          const value = res.headers[name];
          if (value) out.set(name, String(value));
        }
        for (const cookie of res.headers["set-cookie"] ?? []) out.append("set-cookie", cookie);
        if (!out.has("cache-control")) out.set("cache-control", "no-store");
        const status = res.statusCode ?? 502;
        if (NO_BODY_STATUSES.includes(status)) {
          res.resume();
          resolve(new Response(null, { status, headers: out }));
          return;
        }
        resolve(
          new Response(Readable.toWeb(res) as ReadableStream, { status, headers: out }),
        );
      },
    );
    upstream.on("error", () => resolve(json(502, "The Solopg API is not reachable.")));
    req.signal.addEventListener("abort", () => upstream.destroy());

    if (req.body && req.method !== "GET" && req.method !== "HEAD") {
      pipeline(Readable.fromWeb(req.body as unknown as NodeReadableStream), upstream, () => {});
    } else {
      upstream.end();
    }
  });
}
