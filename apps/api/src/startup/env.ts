import { readDashboardHost, readWebPort } from "./solopg-conf.js";

export const ENV = Symbol("ENV");

export interface Env {
  databaseUrl: string;
  secret: string;
  baseUrl: string;
  webOrigin: string;
  setupCode: string;
}

export function loadEnv(source: NodeJS.ProcessEnv = process.env, confPath = "/etc/solopg.conf"): Env {
  if (!source.DATABASE_URL) throw new Error("missing environment variables: DATABASE_URL");
  const secret = source.BETTER_AUTH_SECRET ?? "";
  if (secret.length < 32) throw new Error("BETTER_AUTH_SECRET must be set and at least 32 characters");
  const host = readDashboardHost(confPath);
  const scheme = /^\d+(\.\d+){3}$/.test(host) ? "http" : "https";
  const origin = host ? `${scheme}://${host}` : `http://localhost:${readWebPort(confPath)}`;
  return {
    databaseUrl: source.DATABASE_URL,
    secret,
    baseUrl: origin,
    webOrigin: origin,
    setupCode: source.SETUP_CODE ?? "",
  };
}
