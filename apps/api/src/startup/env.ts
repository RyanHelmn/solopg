import { readWebPort } from "./solopg-conf.js";

export const ENV = Symbol("ENV");

export interface Env {
  databaseUrl: string;
  secret: string;
  baseUrl: string;
  webOrigin: string;
}

export function loadEnv(source: NodeJS.ProcessEnv = process.env, confPath = "/etc/solopg.conf"): Env {
  if (!source.DATABASE_URL) throw new Error("missing environment variables: DATABASE_URL");
  const secret = source.BETTER_AUTH_SECRET ?? "";
  if (secret.length < 32) throw new Error("BETTER_AUTH_SECRET must be set and at least 32 characters");
  const needsPort = !source.WEB_ORIGIN || !source.BETTER_AUTH_URL;
  const local = needsPort ? `http://localhost:${readWebPort(confPath)}` : "";
  return {
    databaseUrl: source.DATABASE_URL,
    secret,
    baseUrl: source.BETTER_AUTH_URL || local,
    webOrigin: source.WEB_ORIGIN || local,
  };
}
