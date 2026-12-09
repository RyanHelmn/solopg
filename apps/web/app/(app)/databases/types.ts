export type Database = {
  name: string;
  size: string;
  exposed: boolean;
  parent: string | null;
  registered: boolean;
  created: string | null;
};

export type ConnectionUrls = { databaseUrl: string; directUrl: string };

export type ImportState = "running" | "done" | "failed";

export type ImportEntry = { name: string; state: ImportState };
