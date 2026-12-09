export type SlowQuery = { query: string; calls: number; meanMs: number; totalMs: number };

export type Stats = { sizeBytes: number; connections: number; slowQueries: SlowQuery[] };

export type Extension = { name: string; version: string | null; defaultVersion: string; description: string; locked: boolean };
