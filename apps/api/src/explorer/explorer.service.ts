import { BadRequestException, HttpException, Inject, Injectable } from "@nestjs/common";
import { SolopgCliService } from "../cli/solopg-cli.service.js";
import { parseConnectionUrls } from "../databases/connection-urls.js";
import { buildDeleteSql, buildInsertSql, buildSelectSql, buildUpdateSql } from "./changes-sql.js";
import type { ChangeDelete, ChangesDto, ChangeUpdate } from "./dto/changes.dto.js";
import type { RowsDto } from "./dto/rows.dto.js";
import { PG_CONNECT, type PgConnect, type PgCredentials, type PgSession } from "./pg-connection.js";
import type { PgField, PgResult } from "./result-collector.js";
import { buildRowsSql, parseFilters } from "./rows-sql.js";

const CREDENTIAL_TTL_MS = 5 * 60 * 1000;
const AUTH_FAILURES = new Set(["28P01", "28000"]);
const QUERY_ROW_CAP = 1000;
const UNDO_BUDGET_CHARS = 600_000;
const BATCH_DEADLINE_MS = 60_000;

const SCHEMA_SQL = `
select n.nspname, c.relname,
  case c.relkind when 'r' then 'table' when 'v' then 'view' when 'm' then 'materialized view'
    when 'p' then 'partitioned table' else 'foreign table' end,
  case when c.relkind in ('r', 'm', 'p') and c.reltuples >= 0 then c.reltuples::bigint::text end,
  a.attname, pg_catalog.format_type(a.atttypid, a.atttypmod), (not a.attnotnull)::text,
  pg_catalog.pg_get_expr(d.adbin, d.adrelid),
  coalesce(a.attnum = any (pk.conkey), false)::text,
  (a.attgenerated <> '')::text, a.attidentity::text,
  (select pg_catalog.json_agg(e.enumlabel order by e.enumsortorder)::text
     from pg_catalog.pg_enum e where e.enumtypid = a.atttypid),
  (select pg_catalog.json_build_array(fn.nspname, fc.relname, fa.attname)::text
     from pg_catalog.pg_constraint fk
     join pg_catalog.pg_class fc on fc.oid = fk.confrelid
     join pg_catalog.pg_namespace fn on fn.oid = fc.relnamespace
     join pg_catalog.pg_attribute fa on fa.attrelid = fk.confrelid and fa.attnum = fk.confkey[1]
     where fk.conrelid = c.oid and fk.contype = 'f' and fk.conkey = array[a.attnum]
     order by fk.oid limit 1)
from pg_catalog.pg_class c
join pg_catalog.pg_namespace n on n.oid = c.relnamespace
left join pg_catalog.pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
left join pg_catalog.pg_attrdef d on d.adrelid = c.oid and d.adnum = a.attnum
left join pg_catalog.pg_constraint pk on pk.conrelid = c.oid and pk.contype = 'p'
where c.relkind in ('r', 'v', 'm', 'p', 'f')
  and n.nspname not in ('pg_catalog', 'information_schema') and n.nspname not like 'pg\\_toast%'
  and pg_catalog.has_schema_privilege(n.oid, 'USAGE')
  and not exists (select 1 from pg_catalog.pg_depend x
    where x.classid = 'pg_catalog.pg_class'::pg_catalog.regclass and x.objid = c.oid and x.deptype = 'e')
order by n.nspname, c.relname, a.attnum`;

const COLUMNS_SQL = `
select a.attname, c.relkind::text, a.attgenerated::text, a.attidentity::text
from pg_catalog.pg_class c
join pg_catalog.pg_namespace n on n.oid = c.relnamespace
join pg_catalog.pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
where n.nspname = $1 and c.relname = $2 and c.relkind in ('r', 'v', 'm', 'p', 'f')
order by a.attnum`;

const PRIMARY_KEY_SQL = `
select a.attname
from pg_catalog.pg_class c
join pg_catalog.pg_namespace n on n.oid = c.relnamespace
join pg_catalog.pg_constraint con on con.conrelid = c.oid and con.contype = 'p'
cross join pg_catalog.unnest(con.conkey) with ordinality as k(attnum, ord)
join pg_catalog.pg_attribute a on a.attrelid = c.oid and a.attnum = k.attnum
where n.nspname = $1 and c.relname = $2
order by k.ord`;

const RELATION_KINDS: Record<string, string> = {
  v: "a view",
  m: "a materialized view",
  f: "a foreign table",
};

const TYPES_SQL = `
select oid::text, pg_catalog.format_type(oid, null)
from pg_catalog.pg_type
where oid = any ($1::pg_catalog.oid[])`;

interface DatabaseError {
  message: string;
  code?: string;
  detail?: string;
  hint?: string;
  position?: string;
}

function isDatabaseError(error: unknown): error is DatabaseError {
  return typeof error === "object" && error !== null && "severity" in error;
}

@Injectable()
export class ExplorerService {
  private readonly credentialCache = new Map<string, { credentials: PgCredentials; expires: number }>();

  constructor(
    private readonly cli: SolopgCliService,
    @Inject(PG_CONNECT) private readonly connect: PgConnect,
  ) {}

  schema(name: string) {
    return this.readSession(name, async (session) => {
      const [result] = await session.query(SCHEMA_SQL);
      const tables: Record<string, unknown>[] = [];
      let current: { schema: string; name: string; columns: unknown[] } | undefined;
      for (const [schema, table, kind, estimated, column, type, nullable, def, primaryKey, generated, identity, enumValues, reference] of result.rows) {
        if (current?.schema !== schema || current.name !== table) {
          current = { schema: schema!, name: table!, columns: [] };
          tables.push({
            schema,
            name: table,
            kind,
            estimatedRows: estimated === null ? null : Number(estimated),
            columns: current.columns,
          });
        }
        if (column !== null) {
          const [refSchema, refTable, refColumn] = reference ? (JSON.parse(reference) as string[]) : [];
          current.columns.push({
            name: column,
            type,
            nullable: nullable === "true",
            default: def,
            primaryKey: primaryKey === "true",
            generated: generated === "true",
            identity: identity === "a" ? "always" : identity === "d" ? "default" : null,
            enumValues: enumValues ? (JSON.parse(enumValues) as string[]) : null,
            references: reference ? { schema: refSchema, table: refTable, column: refColumn } : null,
          });
        }
      }
      return { tables };
    });
  }

  rows(name: string, dto: RowsDto) {
    const limit = dto.limit === undefined ? 100 : Number(dto.limit);
    const offset = dto.offset === undefined ? 0 : Number(dto.offset);
    if (limit < 1 || limit > 500) throw new BadRequestException("limit must be a whole number from 1 to 500");
    const filters = parseFilters(dto.filters);
    return this.readSession(name, async (session) => {
      const [known] = await session.query(COLUMNS_SQL, [dto.schema, dto.table]);
      if (!known.rows.length) {
        throw new BadRequestException(`Table ${dto.schema}.${dto.table} does not exist in database ${name}`);
      }
      const columns = new Set(known.rows.map(([column]) => column));
      for (const column of [dto.sort, ...filters.map((filter) => filter.column)]) {
        if (column !== undefined && !columns.has(column)) {
          throw new BadRequestException(`Column ${column} does not exist in table ${dto.schema}.${dto.table}`);
        }
      }
      const [keys] = await session.query(PRIMARY_KEY_SQL, [dto.schema, dto.table]);
      const { text, values } = buildRowsSql({
        schema: dto.schema,
        table: dto.table,
        sort: dto.sort,
        dir: dto.dir ?? "asc",
        filters,
        primaryKey: keys.rows.map(([column]) => column!),
        limit,
        offset,
      });
      const [result] = await session.query(text, values);
      const [described] = await this.describe(session, [result]);
      return {
        columns: described.columns,
        rows: result.rows.slice(0, limit),
        hasMore: result.rows.length > limit,
      };
    });
  }

  async query(name: string, sql: string) {
    const started = performance.now();
    try {
      const results = await this.withSession(name, false, async (session) =>
        this.describe(session, await session.script(sql, QUERY_ROW_CAP)),
      );
      return {
        results: results.map(({ command, rowCount, columns, rows, truncated }) => ({
          command,
          rowCount,
          columns,
          rows,
          truncated,
        })),
        durationMs: Math.round(performance.now() - started),
      };
    } catch (error) {
      if (!isDatabaseError(error)) throw error;
      const { message, detail, hint, position } = error;
      return {
        error: {
          message,
          ...(detail ? { detail } : {}),
          ...(hint ? { hint } : {}),
          ...(position ? { position: Number(position) } : {}),
        },
        durationMs: Math.round(performance.now() - started),
      };
    }
  }

  async changes(name: string, dto: ChangesDto) {
    const { schema, table } = dto;
    const updates = dto.updates ?? [];
    const inserts = dto.inserts ?? [];
    const deletes = dto.deletes ?? [];
    const total = updates.length + inserts.length + deletes.length;
    if (total < 1 || total > 500) throw new BadRequestException("A save needs between 1 and 500 changes");
    try {
      return await this.withSession(name, false, async (session) => {
        await session.query("set local lock_timeout = 5000");
        const [known] = await session.query(COLUMNS_SQL, [schema, table]);
        if (!known.rows.length) {
          throw new BadRequestException(`Table ${schema}.${table} does not exist in database ${name}`);
        }
        const kind = RELATION_KINDS[known.rows[0]![1]!];
        if (kind) throw new BadRequestException(`${schema}.${table} is ${kind} and cannot be edited here`);
        const columnNames = known.rows.map(([column]) => column!);
        const columns = new Set(columnNames);
        const generated = new Set(known.rows.filter(([, , stored]) => stored).map(([column]) => column!));
        const alwaysIdentity = known.rows.filter(([, , , identity]) => identity === "a").map(([column]) => column!);
        const [keys] = await session.query(PRIMARY_KEY_SQL, [schema, table]);
        const primaryKey = keys.rows.map(([column]) => column!);
        if (!primaryKey.length) {
          throw new BadRequestException(`Table ${schema}.${table} has no primary key, so its rows cannot be edited here`);
        }
        const checkKey = (key: unknown) => {
          const entries = typeof key === "object" && key !== null ? Object.entries(key) : [];
          for (const column of primaryKey) {
            if (!entries.some(([given, value]) => given === column && typeof value === "string")) {
              throw new BadRequestException(`The key for ${schema}.${table} must give a text value for primary key column ${column}`);
            }
          }
          const extra = entries.find(([given]) => !primaryKey.includes(given));
          if (extra) throw new BadRequestException(`Column ${extra[0]} is not a primary key column of ${schema}.${table}`);
        };
        const checkValues = (row: unknown) => {
          if (typeof row !== "object" || row === null) throw new BadRequestException("Each change needs an object of column values");
          for (const [column, value] of Object.entries(row)) {
            if (!columns.has(column)) {
              throw new BadRequestException(`Column ${column} does not exist in table ${schema}.${table}`);
            }
            if (generated.has(column)) {
              throw new BadRequestException(`Column ${column} of table ${schema}.${table} is generated and cannot be written`);
            }
            if (value !== null && typeof value !== "string") {
              throw new BadRequestException(`The value for column ${column} must be text or null`);
            }
          }
        };
        for (const { key, set } of updates) {
          checkKey(key);
          checkValues(set);
          if (!Object.keys(set).length) throw new BadRequestException("An update needs at least one column to set");
        }
        for (const row of inserts) checkValues(row);
        for (const { key } of deletes) checkKey(key);

        const gone = (key: Record<string, string>) => {
          const shown = primaryKey.map((column) => `${column}=${key[column]}`).join(", ");
          return new BadRequestException(`A row you changed no longer exists (key ${shown}). Nothing was saved.`);
        };
        const started = Date.now();
        let kept = 0;
        const guard = (old?: (string | null)[]) => {
          if (Date.now() - started > BATCH_DEADLINE_MS) {
            throw new BadRequestException("This save took too long and was rolled back.");
          }
          for (const value of old ?? []) kept += value?.length ?? 0;
          if (kept > UNDO_BUDGET_CHARS) {
            throw new BadRequestException(
              "These rows are too large to change in one save. Save fewer rows at a time, or use the SQL editor.",
            );
          }
        };
        const record = (entries: [string, string | null][]) => Object.assign(Object.create(null), Object.fromEntries(entries));
        const undo = {
          schema,
          table,
          updates: [] as ChangeUpdate[],
          inserts: [] as Record<string, string | null>[],
          deletes: [] as ChangeDelete[],
        };
        for (const { key } of deletes) {
          guard();
          const built = buildDeleteSql(schema, table, primaryKey, key, columnNames);
          const [written] = await session.query(built.text, built.values, 2);
          if (written.rowCount !== 1) throw gone(key);
          guard(written.rows[0]);
          undo.inserts.push(
            record(columnNames.flatMap((column, index) => (generated.has(column) ? [] : [[column, written.rows[0]![index]!]]))),
          );
        }
        for (const { key, set } of updates) {
          guard();
          const columnsSet = Object.keys(set);
          const old = buildSelectSql(schema, table, primaryKey, key, columnsSet);
          const [found] = await session.query(old.text, old.values, 2);
          if (found.rows.length !== 1) throw gone(key);
          guard(found.rows[0]);
          const built = buildUpdateSql(schema, table, primaryKey, key, set);
          const [written] = await session.query(built.text, built.values);
          if (written.rowCount !== 1) throw gone(key);
          undo.updates.push({
            key: record(primaryKey.map((column) => [column, Object.hasOwn(set, column) ? set[column]! : key[column]!])),
            set: record(columnsSet.map((column, index) => [column, found.rows[0]![index]!])),
          });
        }
        for (const row of inserts) {
          guard();
          const built = buildInsertSql(schema, table, row, primaryKey, alwaysIdentity);
          const [written] = await session.query(built.text, built.values);
          if (written.rows.length !== 1) {
            throw new BadRequestException(
              `A new row was not inserted (a trigger or rule on ${schema}.${table} skipped it). Nothing was saved.`,
            );
          }
          undo.deletes.push({ key: record(primaryKey.map((column, index) => [column, written.rows[0]![index]!])) as Record<string, string> });
        }
        undo.updates.reverse();
        undo.inserts.reverse();
        undo.deletes.reverse();
        return { updated: updates.length, inserted: inserts.length, deleted: deletes.length, undo };
      });
    } catch (error) {
      if (!isDatabaseError(error)) throw error;
      throw new BadRequestException(error.detail ? `${error.message}. ${error.detail}` : error.message);
    }
  }

  private async describe(session: PgSession, results: PgResult[]) {
    const ids = [...new Set(results.flatMap((result) => result.fields.map((field) => field.dataTypeID)))];
    const names = new Map<string, string>();
    if (ids.length) {
      const [lookup] = await session.query(TYPES_SQL, [`{${ids.join(",")}}`]);
      for (const [oid, type] of lookup.rows) names.set(oid!, type!);
    }
    const columns = (fields: PgField[]) =>
      fields.map(({ name, dataTypeID }) => ({ name, type: names.get(String(dataTypeID)) ?? String(dataTypeID) }));
    return results.map((result) => ({ ...result, columns: columns(result.fields) }));
  }

  private readSession<T>(name: string, work: (session: PgSession) => Promise<T>): Promise<T> {
    return this.withSession(name, true, work).catch((error: unknown) => {
      if (isDatabaseError(error)) throw new BadRequestException(error.message);
      throw error;
    });
  }

  private async withSession<T>(
    name: string,
    readOnly: boolean,
    work: (session: PgSession) => Promise<T>,
  ): Promise<T> {
    const session = await this.open(name);
    try {
      await session.query("set statement_timeout = 30000");
      await session.query("set client_connection_check_interval = 1000");
      if (readOnly) await session.query("set synchronize_seqscans = off");
      await session.query(readOnly ? "begin read only" : "begin");
      const result = await work(session);
      await session.query("commit");
      return result;
    } catch (error) {
      await session.query("rollback").catch(() => undefined);
      if (error instanceof HttpException || isDatabaseError(error)) throw error;
      throw new BadRequestException(`The connection to database ${name} failed: ${(error as Error).message}`);
    } finally {
      await session.end();
    }
  }

  private async open(name: string, fresh = false): Promise<PgSession> {
    const credentials = await this.credentials(name, fresh);
    try {
      return await this.connect(credentials);
    } catch (error) {
      const { message, code } = error as { message: string; code?: string };
      if (!fresh && code && AUTH_FAILURES.has(code)) {
        this.credentialCache.delete(name);
        return this.open(name, true);
      }
      throw new BadRequestException(
        `Could not connect to database ${name} as its own user on 127.0.0.1:${credentials.port}: ${message}.`,
      );
    }
  }

  private async credentials(name: string, fresh: boolean): Promise<PgCredentials> {
    const cached = this.credentialCache.get(name);
    if (!fresh && cached && cached.expires > Date.now()) return cached.credentials;
    const { databaseUrl, directUrl } = parseConnectionUrls(await this.cli.run(["url", name]));
    const url = new URL(databaseUrl);
    const credentials = {
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      port: Number(new URL(directUrl).port || 5432),
      database: decodeURIComponent(url.pathname.slice(1)),
    };
    this.credentialCache.set(name, { credentials, expires: Date.now() + CREDENTIAL_TTL_MS });
    return credentials;
  }
}
