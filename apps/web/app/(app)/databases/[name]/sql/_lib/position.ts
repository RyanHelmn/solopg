import type { ErrorLocation } from "./types";

export function errorLocation(doc: string, selectionFrom: number, position: number): ErrorLocation {
  const offset = Math.min(Math.max(selectionFrom + position - 1, 0), doc.length);
  const before = doc.slice(0, offset);
  const line = before.split("\n").length;
  const column = offset - (before.lastIndexOf("\n") + 1) + 1;
  return { offset, line, column };
}
