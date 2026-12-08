import { readFileSync } from "node:fs";

export function parseConf(text: string): Record<string, string> {
  const values: Record<string, string> = {};
  for (const line of text.split("\n")) {
    const match = /^([A-Z_]+)=(.*)$/.exec(line.trim());
    if (match) values[match[1]] = match[2].replace(/^(["'])(.*)\1$/, "$2");
  }
  return values;
}

function readConf(path: string): Record<string, string> {
  try {
    return parseConf(readFileSync(path, "utf8"));
  } catch {
    throw new Error(`cannot read ${path}: run 'solopg init' on this server`);
  }
}

export function readApiPort(path: string): number {
  const port = Number(readConf(path).API_PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`API_PORT is missing or invalid in ${path}`);
  }
  return port;
}

export function readWebPort(path: string): number {
  const values = readConf(path);
  const port = Number(values.WEB_PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`WEB_PORT is missing or invalid in ${path}: run 'solopg init' on this server`);
  }
  return port;
}

export function readDashboardHost(path: string): string {
  const host = (readConf(path).DASHBOARD_HOST ?? "").toLowerCase();
  if (host && !/^[A-Za-z0-9.-]+$/.test(host)) {
    throw new Error(`DASHBOARD_HOST in ${path} must be a plain hostname, for example dash.example.com`);
  }
  return host;
}
