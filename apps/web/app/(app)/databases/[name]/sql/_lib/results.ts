import type { StatementResult } from "./types";

const COUNTED_COMMANDS = new Set(["INSERT", "UPDATE", "DELETE", "MERGE", "COPY", "MOVE", "FETCH"]);

function count(value: number) {
  return value.toLocaleString("en-US");
}

function hasCount(result: StatementResult) {
  return result.rowCount !== null && (result.columns.length > 0 || COUNTED_COMMANDS.has(result.command));
}

export function resultLabel(result: StatementResult) {
  return hasCount(result) ? `${result.command} ${count(result.rowCount ?? 0)}` : result.command;
}

export function confirmation(result: StatementResult) {
  if (!hasCount(result)) return `${result.command} done`;
  const rows = result.rowCount ?? 0;
  return `${result.command}: ${count(rows)} ${rows === 1 ? "row" : "rows"} affected`;
}

export function rowsShown(result: StatementResult) {
  const shown = result.rows.length;
  if (result.truncated && result.rowCount !== null) return `Showing the first ${count(shown)} of ${count(result.rowCount)} rows`;
  return shown === 1 ? "1 row" : `${count(shown)} rows`;
}

export function formatDuration(ms: number) {
  const rounded = Math.round(ms);
  return rounded < 1000 ? `${rounded} ms` : `${(ms / 1000).toFixed(1)} s`;
}

export function changesSchema(results: StatementResult[]) {
  return results.some((result) => result.command !== "SELECT");
}

export function runSummary(results: StatementResult[], durationMs: number) {
  const statements = results.length === 1 ? "1 statement" : `${results.length} statements`;
  return `Run finished: ${statements} in ${formatDuration(durationMs)}`;
}
