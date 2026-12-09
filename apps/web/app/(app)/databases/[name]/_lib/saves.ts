import type { ChangesBody } from "./staged";

export const SAVES_LIMIT = 50;

export type SaveEntry = {
  id: number;
  at: number;
  schema: string;
  table: string;
  updated: number;
  inserted: number;
  deleted: number;
  undo: ChangesBody;
  undone: boolean;
};

const NONE: SaveEntry[] = [];
const saves = new Map<string, SaveEntry[]>();
const listeners = new Set<() => void>();
let nextId = 0;

function publish(name: string, entries: SaveEntry[]) {
  saves.set(name, entries);
  listeners.forEach((listener) => listener());
}

export function subscribeSaves(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function readSaves(name: string) {
  return saves.get(name) ?? NONE;
}

export function recordSave(name: string, save: Omit<SaveEntry, "id" | "at" | "undone">) {
  const entry: SaveEntry = { ...save, id: nextId++, at: Date.now(), undone: false };
  publish(name, [entry, ...readSaves(name)].slice(0, SAVES_LIMIT));
}

export function flipSave(name: string, id: number, undo: ChangesBody) {
  publish(
    name,
    readSaves(name).map((entry) => (entry.id === id ? { ...entry, undo, undone: !entry.undone } : entry)),
  );
}

export function clearSaves(name: string) {
  publish(name, NONE);
}

export function summarizeSave({ updated, inserted, deleted }: Pick<SaveEntry, "updated" | "inserted" | "deleted">) {
  return [
    updated > 0 && `${updated} edited`,
    inserted > 0 && `${inserted} added`,
    deleted > 0 && `${deleted} deleted`,
  ]
    .filter(Boolean)
    .join(" · ");
}
