import { readFile } from "node:fs/promises";

export const CONF_PATH = "/etc/solopg.conf";

export type ApiTarget = { host: string; port: number };

export function parseConf(text: string): Record<string, string> {
  const values: Record<string, string> = {};
  for (const line of text.split("\n")) {
    const match = /^([A-Z_]+)=(.*)$/.exec(line.trim());
    if (match) values[match[1]] = match[2].replace(/^(["'])(.*)\1$/, "$2");
  }
  return values;
}

const cache = new Map<string, ApiTarget>();

export async function getApiTarget(path = CONF_PATH): Promise<ApiTarget | null> {
  const cached = cache.get(path);
  if (cached) return cached;
  const target = await readApiTarget(path);
  if (target) cache.set(path, target);
  return target;
}

export async function readApiTarget(path = CONF_PATH): Promise<ApiTarget | null> {
  let text: string;
  try {
    text = await readFile(/*turbopackIgnore: true*/ path, "utf8");
  } catch {
    return null;
  }
  const values = parseConf(text);
  const host = values.PRIVATE_HOST;
  const port = Number(values.API_PORT);
  if (!host || !Number.isInteger(port) || port < 1 || port > 65535) return null;
  return { host, port };
}
