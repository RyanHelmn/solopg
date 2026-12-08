export type Database = {
  name: string;
  owner: string;
  size: string;
  exposed: boolean;
  parent: string | null;
  registered: boolean;
};

export type ConnectionUrls = { databaseUrl: string; directUrl: string };
