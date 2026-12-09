import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import { BadRequestException, type INestApplication } from "@nestjs/common";
import request from "supertest";
import { createTestApp } from "../testing/create-test-app.js";
import type { PgResult } from "./result-collector.js";

type TestApp = Awaited<ReturnType<typeof createTestApp>>;

const URLS = "DATABASE_URL=postgresql://shop:p%40ss@127.0.0.1:6432/shop?pgbouncer=true\nDIRECT_URL=postgresql://shop:p%40ss@db.example.test:5432/shop\n";

const result = (over: Partial<PgResult>): PgResult => ({
  command: "SELECT",
  rowCount: 0,
  fields: [],
  rows: [],
  truncated: false,
  ...over,
});

const typeLookup = result({ rows: [["23", "integer"], ["25", "text"]] });
const idName = [
  { name: "id", dataTypeID: 23 },
  { name: "name", dataTypeID: 25 },
];

function sqlOf(app: TestApp) {
  return app.pgSession.query.mock.calls.map(([text]) => text);
}

describe("explorer routes", () => {
  let t: TestApp;
  let app: INestApplication;

  beforeEach(async () => {
    t = await createTestApp();
    app = t.app;
    t.cli.run.mockResolvedValue(URLS);
    t.pgSession.query.mockResolvedValue([result({})]);
  });

  afterEach(() => app.close());

  it("connects as the database's own role on loopback and caches the credentials", async () => {
    await request(app.getHttpServer()).get("/databases/shop/explorer/schema").expect(200);
    await request(app.getHttpServer()).get("/databases/shop/explorer/schema").expect(200);
    expect(t.cli.run).toHaveBeenCalledTimes(1);
    expect(t.cli.run).toHaveBeenCalledWith(["url", "shop"]);
    expect(t.pgConnect).toHaveBeenCalledWith({ user: "shop", password: "p@ss", port: 6432, database: "shop" });
    expect(t.pgSession.end).toHaveBeenCalledTimes(2);
  });

  it("rejects bad database names and signed-out callers", async () => {
    await request(app.getHttpServer()).get("/databases/Bad-Name/explorer/schema").expect(400);
    const out = await createTestApp(false);
    await request(out.app.getHttpServer()).get("/databases/shop/explorer/schema").expect(401);
    await out.app.close();
  });

  it("passes the CLI error for an unregistered database through", async () => {
    t.cli.run.mockRejectedValue(new BadRequestException("there is no stored password for shop"));
    const res = await request(app.getHttpServer()).get("/databases/shop/explorer/schema").expect(400);
    expect(res.body.message).toContain("there is no stored password for shop");
  });

  it("retries once with fresh credentials after an authentication failure", async () => {
    await request(app.getHttpServer()).get("/databases/shop/explorer/schema").expect(200);
    t.pgConnect.mockRejectedValueOnce(Object.assign(new Error("password authentication failed"), { code: "28P01" }));
    await request(app.getHttpServer()).get("/databases/shop/explorer/schema").expect(200);
    expect(t.cli.run).toHaveBeenCalledTimes(2);
  });

  it("explains a connection failure without leaking the password", async () => {
    t.pgConnect.mockRejectedValue(new Error("connect ECONNREFUSED 127.0.0.1:6432"));
    const res = await request(app.getHttpServer()).get("/databases/shop/explorer/schema").expect(400);
    expect(res.body.message).toBe(
      "Could not connect to database shop: connect ECONNREFUSED 127.0.0.1:6432. Run 'solopg setup-pooler' on the server if pooled connections have never worked.",
    );
    expect(JSON.stringify(res.body)).not.toContain("p@ss");
  });

  describe("GET schema", () => {
    it("groups catalog rows into tables with columns", async () => {
      t.pgSession.query
        .mockResolvedValueOnce([result({})])
        .mockResolvedValueOnce([result({})])
        .mockResolvedValueOnce([
          result({
            rows: [
              ["public", "users", "table", "42", "id", "integer", "false", "nextval('s'::regclass)", "true"],
              ["public", "users", "table", "42", "email", "text", "true", null, "false"],
              ["public", "v", "view", null, "id", "integer", "true", null, "false"],
            ],
          }),
        ]);
      const res = await request(app.getHttpServer()).get("/databases/shop/explorer/schema").expect(200);
      expect(res.headers["cache-control"]).toBe("no-store");
      expect(res.body).toEqual({
        tables: [
          {
            schema: "public",
            name: "users",
            kind: "table",
            estimatedRows: 42,
            columns: [
              { name: "id", type: "integer", nullable: false, default: "nextval('s'::regclass)", primaryKey: true },
              { name: "email", type: "text", nullable: true, default: null, primaryKey: false },
            ],
          },
          {
            schema: "public",
            name: "v",
            kind: "view",
            estimatedRows: null,
            columns: [{ name: "id", type: "integer", nullable: true, default: null, primaryKey: false }],
          },
        ],
      });
      expect(sqlOf(t).slice(0, 2)).toEqual(["begin read only", "set local statement_timeout = 30000"]);
      expect(sqlOf(t).at(-1)).toBe("commit");
    });
  });

  describe("GET rows", () => {
    const route = "/databases/shop/explorer/rows";

    function catalogHas(...columns: string[]) {
      t.pgSession.query
        .mockResolvedValueOnce([result({})])
        .mockResolvedValueOnce([result({})])
        .mockResolvedValueOnce([result({ rows: columns.map((c) => [c]) })]);
    }

    it("returns a page, the column types and hasMore", async () => {
      catalogHas("id", "name");
      t.pgSession.query
        .mockResolvedValueOnce([result({ fields: idName, rows: [["1", "a"], ["2", null], ["3", "c"]] })])
        .mockResolvedValueOnce([typeLookup]);
      const filters = encodeURIComponent(JSON.stringify([{ column: "name", op: "contains", value: "a" }]));
      const res = await request(app.getHttpServer())
        .get(`${route}?schema=public&table=users&limit=2&offset=4&sort=id&dir=desc&filters=${filters}`)
        .expect(200);
      expect(res.body).toEqual({
        columns: [{ name: "id", type: "integer" }, { name: "name", type: "text" }],
        rows: [["1", "a"], ["2", null]],
        hasMore: true,
      });
      expect(t.pgSession.query).toHaveBeenCalledWith(
        'select * from "public"."users" where "name"::text ilike $1 order by "id" desc limit $2 offset $3',
        ["%a%", 3, 4],
      );
      expect(t.pgSession.query).toHaveBeenCalledWith(expect.stringContaining("pg_catalog.pg_attribute"), ["public", "users"]);
    });

    it("defaults to 100 rows from offset 0", async () => {
      catalogHas("id");
      t.pgSession.query.mockResolvedValueOnce([result({})]);
      await request(app.getHttpServer()).get(`${route}?schema=public&table=users`).expect(200);
      expect(t.pgSession.query).toHaveBeenCalledWith('select * from "public"."users" limit $1 offset $2', [101, 0]);
    });

    it("rejects tables and columns that are not in the catalog", async () => {
      t.pgSession.query.mockResolvedValueOnce([result({})]).mockResolvedValueOnce([result({})]).mockResolvedValueOnce([result({})]);
      const missing = await request(app.getHttpServer()).get(`${route}?schema=public&table=nope`).expect(400);
      expect(missing.body.message).toBe("Table public.nope does not exist in database shop");
      catalogHas("id");
      const sort = await request(app.getHttpServer()).get(`${route}?schema=public&table=users&sort=${encodeURIComponent('id"; --')}`).expect(400);
      expect(sort.body.message).toContain("does not exist in table public.users");
      catalogHas("id");
      const filters = encodeURIComponent(JSON.stringify([{ column: "ghost", op: "null" }]));
      await request(app.getHttpServer()).get(`${route}?schema=public&table=users&filters=${filters}`).expect(400);
      expect(sqlOf(t).some((sql) => sql.startsWith("select *"))).toBe(false);
    });

    it.each([
      ["limit=0"],
      ["limit=501"],
      ["limit=abc"],
      ["offset=-1"],
      ["dir=up"],
      ["filters=%5B"],
      ["extra=1"],
    ])("rejects %s", async (qs) => {
      await request(app.getHttpServer()).get(`${route}?schema=public&table=users&${qs}`).expect(400);
    });

    it("turns a PostgreSQL error from the filter into a 400", async () => {
      catalogHas("id");
      t.pgSession.query.mockRejectedValueOnce(Object.assign(new Error('invalid input syntax for type integer: "x"'), { severity: "ERROR" }));
      const filters = encodeURIComponent(JSON.stringify([{ column: "id", op: "eq", value: "x" }]));
      const res = await request(app.getHttpServer()).get(`${route}?schema=public&table=users&filters=${filters}`).expect(400);
      expect(res.body.message).toContain("invalid input syntax");
      expect(sqlOf(t).at(-1)).toBe("rollback");
    });
  });

  describe("POST query", () => {
    const route = "/databases/shop/explorer/query";

    it("returns one entry per statement with type names, committing the work", async () => {
      t.pgSession.query.mockResolvedValueOnce([result({})]).mockResolvedValueOnce([result({})]).mockResolvedValueOnce([typeLookup]).mockResolvedValueOnce([result({})]);
      t.pgSession.script.mockResolvedValue([
        result({ command: "UPDATE", rowCount: 2000, fields: idName, rows: [["1", "a"]], truncated: true }),
        result({ command: "CREATE", rowCount: null }),
      ]);
      const res = await request(app.getHttpServer()).post(route).send({ sql: "update t set a=1 returning *; create table z()" }).expect(200);
      expect(res.headers["cache-control"]).toBe("no-store");
      expect(res.body.results).toEqual([
        { command: "UPDATE", rowCount: 2000, columns: [{ name: "id", type: "integer" }, { name: "name", type: "text" }], rows: [["1", "a"]], truncated: true },
        { command: "CREATE", rowCount: null, columns: [], rows: [], truncated: false },
      ]);
      expect(typeof res.body.durationMs).toBe("number");
      expect(t.pgSession.script).toHaveBeenCalledWith("update t set a=1 returning *; create table z()", 1000);
      expect(sqlOf(t)[0]).toBe("begin");
      expect(sqlOf(t).at(-1)).toBe("commit");
    });

    it("falls back to the OID when a type cannot be resolved", async () => {
      t.pgSession.script.mockResolvedValue([result({ fields: [{ name: "x", dataTypeID: 99999 }] })]);
      t.pgSession.query.mockResolvedValueOnce([result({})]).mockResolvedValueOnce([result({})]).mockResolvedValueOnce([result({})]);
      const res = await request(app.getHttpServer()).post(route).send({ sql: "select 1" }).expect(200);
      expect(res.body.results[0].columns).toEqual([{ name: "x", type: "99999" }]);
    });

    it("answers a SQL error with 200, rolling back", async () => {
      t.pgSession.script.mockRejectedValue(
        Object.assign(new Error('relation "nope" does not exist'), { severity: "ERROR", code: "42P01", position: "15", hint: "check spelling" }),
      );
      const res = await request(app.getHttpServer()).post(route).send({ sql: "select * from nope" }).expect(200);
      expect(res.body.error).toEqual({ message: 'relation "nope" does not exist', hint: "check spelling", position: 15 });
      expect(typeof res.body.durationMs).toBe("number");
      expect(sqlOf(t).at(-1)).toBe("rollback");
    });

    it("answers a dropped connection with a 400", async () => {
      t.pgSession.script.mockRejectedValue(new Error("Connection terminated unexpectedly"));
      const res = await request(app.getHttpServer()).post(route).send({ sql: "select 1" }).expect(400);
      expect(res.body.message).toBe("The connection to database shop failed: Connection terminated unexpectedly");
    });

    it.each([[{}], [{ sql: "" }], [{ sql: "x".repeat(100001) }], [{ sql: 5 }]])("rejects body %#", async (body) => {
      await request(app.getHttpServer()).post(route).send(body).expect(400);
    });
  });
});
