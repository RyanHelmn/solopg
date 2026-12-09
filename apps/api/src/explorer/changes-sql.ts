import pg from "pg";

export type Cell = string | null;

interface BuiltSql {
  text: string;
  values: Cell[];
}

const quote = pg.escapeIdentifier;

function target(schema: string, table: string): string {
  return `${quote(schema)}.${quote(table)}`;
}

function keyCondition(primaryKey: string[], key: Record<string, string>, values: Cell[]): string {
  return primaryKey
    .map((column) => {
      values.push(key[column]!);
      return `${quote(column)} = $${values.length}`;
    })
    .join(" and ");
}

export function buildUpdateSql(
  schema: string,
  table: string,
  primaryKey: string[],
  key: Record<string, string>,
  set: Record<string, Cell>,
): BuiltSql {
  const values: Cell[] = [];
  const assignments = Object.entries(set).map(([column, value]) => {
    values.push(value);
    return `${quote(column)} = $${values.length}`;
  });
  const where = keyCondition(primaryKey, key, values);
  return { text: `update ${target(schema, table)} set ${assignments.join(", ")} where ${where}`, values };
}

export function buildSelectSql(
  schema: string,
  table: string,
  primaryKey: string[],
  key: Record<string, string>,
  columns: string[],
): BuiltSql {
  const values: Cell[] = [];
  const where = keyCondition(primaryKey, key, values);
  const names = columns.map((column) => quote(column)).join(", ");
  return { text: `select ${names} from ${target(schema, table)} where ${where} for update`, values };
}

export function buildInsertSql(
  schema: string,
  table: string,
  row: Record<string, Cell>,
  primaryKey: string[],
  alwaysIdentity: string[],
): BuiltSql {
  const columns = Object.keys(row);
  const returning = primaryKey.map((column) => quote(column)).join(", ");
  if (!columns.length) return { text: `insert into ${target(schema, table)} default values returning ${returning}`, values: [] };
  const names = columns.map((column) => quote(column)).join(", ");
  const placeholders = columns.map((_, index) => `$${index + 1}`).join(", ");
  const overriding = columns.some((column) => alwaysIdentity.includes(column)) ? " overriding system value" : "";
  return {
    text: `insert into ${target(schema, table)} (${names})${overriding} values (${placeholders}) returning ${returning}`,
    values: columns.map((column) => row[column]!),
  };
}

export function buildDeleteSql(
  schema: string,
  table: string,
  primaryKey: string[],
  key: Record<string, string>,
  columns: string[],
): BuiltSql {
  const values: Cell[] = [];
  const where = keyCondition(primaryKey, key, values);
  const returning = columns.map((column) => quote(column)).join(", ");
  return { text: `delete from ${target(schema, table)} where ${where} returning ${returning}`, values };
}
