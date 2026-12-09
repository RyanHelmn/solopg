import pg from "pg";
import { type Cell, type PgResult, ResultCollector } from "./result-collector.js";

export const PG_CONNECT = Symbol("PG_CONNECT");

export interface PgCredentials {
  user: string;
  password: string;
  port: number;
  database: string;
}

export interface PgSession {
  query(text: string, values?: (string | number | null)[], rowCap?: number): Promise<PgResult[]>;
  script(text: string, rowCap: number): Promise<PgResult[]>;
  end(): Promise<void>;
}

export type PgConnect = (credentials: PgCredentials) => Promise<PgSession>;

const CONNECTION_TIMEOUT_MS = 5000;
const ANSWER_GUARD_MS = 35000;

const CANCEL_LINGER_MS = 2000;

const rawTextTypes = { getTypeParser: () => (value: string) => value };

export const connectPg: PgConnect = async (credentials) => {
  const config = {
    host: "127.0.0.1",
    ...credentials,
    ssl: false,
    connectionTimeoutMillis: CONNECTION_TIMEOUT_MS,
    types: rawTextTypes,
  };
  const client = new pg.Client(config);
  client.on("error", () => undefined);
  await client.connect();

  const cancelBackend = (query: pg.Query) => {
    try {
      const canceller = new pg.Client(config) as unknown as {
        connection: pg.Client["connection"];
        cancel(target: pg.Client, query: pg.Query): void;
      };
      canceller.connection.on("error", () => undefined);
      canceller.cancel(client, query);
      setTimeout(() => canceller.connection.stream.destroy(), CANCEL_LINGER_MS).unref();
    } catch {
      return;
    }
  };

  const execute = (text: string, values: (string | number | null)[] | undefined, rowCap: number) =>
    new Promise<PgResult[]>((resolve, reject) => {
      const collector = new ResultCollector(rowCap);
      const query = new pg.Query({ text, values, rowMode: "array" } as pg.QueryConfig);
      const guard = setTimeout(() => {
        cancelBackend(query);
        client.connection.stream.destroy();
        reject(new Error("PostgreSQL did not answer in time"));
      }, ANSWER_GUARD_MS);
      query.on("row", (row: Cell[], result?: object) => collector.onRow(result as object, row));
      query.on("error", (error) => {
        clearTimeout(guard);
        reject(error);
      });
      query.on("end", (end) => {
        clearTimeout(guard);
        resolve(collector.finish(end));
      });
      client.query(query);
    });

  return {
    query: (text, values, rowCap = Infinity) => execute(text, values, rowCap),
    script: (text, rowCap) => execute(text, undefined, rowCap),
    end: async () => {
      try {
        await client.end();
      } catch {
        return;
      }
    },
  };
};
