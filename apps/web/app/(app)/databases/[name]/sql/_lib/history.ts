import type { HistoryEntry } from "./types";

export const HISTORY_LIMIT = 50;

const listeners = new Set<() => void>();

function key(name: string) {
  return `solopg:sql-history:${name}`;
}

export function readHistoryRaw(name: string) {
  return localStorage.getItem(key(name));
}

export function parseHistory(raw: string | null): HistoryEntry[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data.filter(
      (entry): entry is HistoryEntry =>
        typeof entry?.sql === "string" && typeof entry.ranAt === "number" && typeof entry.failed === "boolean",
    );
  } catch {
    return [];
  }
}

function write(name: string, entries: HistoryEntry[]) {
  if (entries.length === 0) localStorage.removeItem(key(name));
  else localStorage.setItem(key(name), JSON.stringify(entries));
  listeners.forEach((listener) => listener());
}

export function addHistory(name: string, sql: string, failed: boolean, ranAt = Date.now()) {
  const trimmed = sql.trim();
  if (!trimmed) return;
  const rest = parseHistory(readHistoryRaw(name)).filter((entry) => entry.sql !== trimmed);
  write(name, [{ sql: trimmed, ranAt, failed }, ...rest].slice(0, HISTORY_LIMIT));
}

export function clearHistory(name: string) {
  write(name, []);
}

export function subscribeHistory(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}
