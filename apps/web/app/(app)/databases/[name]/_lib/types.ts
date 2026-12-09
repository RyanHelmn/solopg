export type Column = { name: string; type: string };
export type Cell = string | null;

export type SchemaColumn = {
  name: string;
  type: string;
  nullable: boolean;
  default: string | null;
  primaryKey: boolean;
  generated: boolean;
  identity: "always" | "default" | null;
};

export type TableKind = "table" | "view" | "materialized view" | "partitioned table" | "foreign table";

export type SchemaTable = {
  schema: string;
  name: string;
  kind: TableKind;
  estimatedRows: number | null;
  columns: SchemaColumn[];
};

export type Schema = { tables: SchemaTable[] };

export type RowsPage = { columns: Column[]; rows: Cell[][]; hasMore: boolean };

export type Sort = { column: string; dir: "asc" | "desc" };
