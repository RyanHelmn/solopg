import type { Cell, Column } from "../../_lib/types";

export type StatementResult = {
  command: string;
  rowCount: number | null;
  columns: Column[];
  rows: Cell[][];
  truncated: boolean;
};

export type SqlError = { message: string; detail?: string; hint?: string; position?: number };

export type QueryResponse = { results: StatementResult[]; durationMs: number } | { error: SqlError; durationMs: number };

export type RunRequest = { doc: string; from: number; to: number };

export type ErrorLocation = { offset: number; line: number; column: number };

export type RunOutcome =
  | { kind: "results"; results: StatementResult[]; durationMs: number }
  | { kind: "sql-error"; error: SqlError; durationMs: number; location: ErrorLocation | null }
  | { kind: "failed"; message: string };

export type HistoryEntry = { sql: string; ranAt: number; failed: boolean };
