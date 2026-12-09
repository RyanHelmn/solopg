import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { BadRequestException, type INestApplication } from "@nestjs/common";
import request from "supertest";
import { createTestApp, WEB_ORIGIN } from "../testing/create-test-app.js";
import { ExplorerService } from "./explorer.service.js";
import type { PgResult } from "./result-collector.js";

type TestApp = Awaited<ReturnType<typeof createTestApp>>;

const URLS = "DATABASE_URL=postgresql://shop:p%40ss@127.0.0.1:6432/shop?pgbouncer=true\nDIRECT_URL=postgresql://shop:p%40ss@db.example.test:5433/shop\n";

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
    expect(t.pgConnect).toHaveBeenCalledWith({ user: "shop", password: "p@ss", port: 5433, database: "shop" });
    expect(t.pgSession.end).toHaveBeenCalledTimes(2);
  });

  it("rejects bad database names and signed-out callers", async () => {
    await request(app.getHttpServer()).get("/databases/Bad-Name/explorer/schema").expect(400);
    const out = await createTestApp(false);
    await request(out.app.getHttpServer()).get("/databases/shop/explorer/schema").expect(401);
    await out.app.close();
  });

  it("rejects the arbitrary-SQL route when signed out and never connects", async () => {
    const out = await createTestApp(false);
    await request(out.app.getHttpServer()).post("/databases/shop/explorer/query").send({ sql: "select 1" }).expect(401);
    expect(out.cli.run).not.toHaveBeenCalled();
    expect(out.pgConnect).not.toHaveBeenCalled();
    await out.app.close();
  });

  it("rejects the arbitrary-SQL route from a foreign origin and never connects", async () => {
    const res = await request(app.getHttpServer())
      .post("/databases/shop/explorer/query")
      .set("Origin", "https://evil.example")
      .send({ sql: "select 1" })
      .expect(403);
    expect(res.body.message).toBe("origin not allowed");
    expect(t.pgConnect).not.toHaveBeenCalled();
    t.pgSession.script.mockResolvedValue([]);
    await request(app.getHttpServer())
      .post("/databases/shop/explorer/query")
      .set("Origin", WEB_ORIGIN)
      .send({ sql: "select 1" })
      .expect(200);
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
    t.pgConnect.mockRejectedValue(new Error("connect ECONNREFUSED 127.0.0.1:5433"));
    const res = await request(app.getHttpServer()).get("/databases/shop/explorer/schema").expect(400);
    expect(res.body.message).toBe(
      "Could not connect to database shop as its own user on 127.0.0.1:5433: connect ECONNREFUSED 127.0.0.1:5433.",
    );
    expect(JSON.stringify(res.body)).not.toContain("p@ss");
  });

  describe("GET schema", () => {
    it("groups catalog rows into tables with columns", async () => {
      t.pgSession.query
        .mockResolvedValueOnce([result({})])
        .mockResolvedValueOnce([result({})])
        .mockResolvedValueOnce([result({})])
        .mockResolvedValueOnce([result({})])
        .mockResolvedValueOnce([
          result({
            rows: [
              ["public", "users", "table", "42", "id", "integer", "false", "nextval('s'::regclass)", "true", "false", "", null, null],
              ["public", "users", "table", "42", "email", "text", "true", null, "false", "false", "", null, null],
              ["public", "users", "table", "42", "seq", "integer", "false", null, "false", "false", "a", null, null],
              ["public", "users", "table", "42", "lower_email", "text", "true", "lower(email)", "false", "true", "", null, null],
              ["public", "users", "table", "42", "plan", "plan", "false", null, "false", "false", "", '["free","pro, annual"]', null],
              ["public", "users", "table", "42", "team_id", "integer", "true", null, "false", "false", "", null, '["org","teams","id"]'],
              ["public", "v", "view", null, "id", "integer", "true", null, "false", "false", "d", null, null],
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
              { name: "id", type: "integer", nullable: false, default: "nextval('s'::regclass)", primaryKey: true, generated: false, identity: null, enumValues: null, references: null },
              { name: "email", type: "text", nullable: true, default: null, primaryKey: false, generated: false, identity: null, enumValues: null, references: null },
              { name: "seq", type: "integer", nullable: false, default: null, primaryKey: false, generated: false, identity: "always", enumValues: null, references: null },
              { name: "lower_email", type: "text", nullable: true, default: "lower(email)", primaryKey: false, generated: true, identity: null, enumValues: null, references: null },
              { name: "plan", type: "plan", nullable: false, default: null, primaryKey: false, generated: false, identity: null, enumValues: ["free", "pro, annual"], references: null },
              {
                name: "team_id",
                type: "integer",
                nullable: true,
                default: null,
                primaryKey: false,
                generated: false,
                identity: null,
                enumValues: null,
                references: { schema: "org", table: "teams", column: "id" },
              },
            ],
          },
          {
            schema: "public",
            name: "v",
            kind: "view",
            estimatedRows: null,
            columns: [{ name: "id", type: "integer", nullable: true, default: null, primaryKey: false, generated: false, identity: "default", enumValues: null, references: null }],
          },
        ],
      });
      expect(sqlOf(t).slice(0, 5)).toEqual([
        "set statement_timeout = 30000",
        "set client_connection_check_interval = 1000",
        "set synchronize_seqscans = off",
        "begin read only",
        expect.stringContaining("pg_catalog.pg_class"),
      ]);
      expect(sqlOf(t).at(-1)).toBe("commit");
    });
  });

  describe("GET schema errors", () => {
    it("answers a PostgreSQL error from the catalog query with a 400, not a 500", async () => {
      t.pgSession.query
        .mockResolvedValueOnce([result({})])
        .mockResolvedValueOnce([result({})])
        .mockResolvedValueOnce([result({})])
        .mockResolvedValueOnce([result({})])
        .mockRejectedValueOnce(Object.assign(new Error("canceling statement due to statement timeout"), { severity: "ERROR" }));
      const res = await request(app.getHttpServer()).get("/databases/shop/explorer/schema").expect(400);
      expect(res.body.message).toBe("canceling statement due to statement timeout");
    });
  });

  describe("GET rows", () => {
    const route = "/databases/shop/explorer/rows";

    function catalogHas(columns: string[], keys?: string[]) {
      t.pgSession.query
        .mockResolvedValueOnce([result({})])
        .mockResolvedValueOnce([result({})])
        .mockResolvedValueOnce([result({})])
        .mockResolvedValueOnce([result({})])
        .mockResolvedValueOnce([result({ rows: columns.map((c) => [c]) })]);
      if (keys) t.pgSession.query.mockResolvedValueOnce([result({ rows: keys.map((c) => [c]) })]);
    }

    it("returns a page, the column types and hasMore", async () => {
      catalogHas(["id", "name"], ["id"]);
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

    it("orders by the primary key read from the catalog", async () => {
      catalogHas(["id", "name"], ["id"]);
      t.pgSession.query.mockResolvedValueOnce([result({})]);
      await request(app.getHttpServer()).get(`${route}?schema=public&table=users&sort=name`).expect(200);
      expect(t.pgSession.query).toHaveBeenCalledWith(expect.stringContaining("pg_catalog.pg_constraint"), ["public", "users"]);
      expect(t.pgSession.query).toHaveBeenCalledWith(
        'select * from "public"."users" order by "name" asc, "id" asc limit $1 offset $2',
        [101, 0],
      );
    });

    it("answers a PostgreSQL error from the session setup with a 400", async () => {
      t.pgSession.query.mockRejectedValueOnce(Object.assign(new Error("permission denied"), { severity: "FATAL" }));
      const res = await request(app.getHttpServer()).get(`${route}?schema=public&table=users`).expect(400);
      expect(res.body.message).toBe("permission denied");
      expect(t.pgSession.end).toHaveBeenCalledTimes(1);
    });

    it("defaults to 100 rows from offset 0", async () => {
      catalogHas(["id"], []);
      t.pgSession.query.mockResolvedValueOnce([result({})]);
      await request(app.getHttpServer()).get(`${route}?schema=public&table=users`).expect(200);
      expect(t.pgSession.query).toHaveBeenCalledWith('select * from "public"."users" limit $1 offset $2', [101, 0]);
    });

    it("rejects tables and columns that are not in the catalog", async () => {
      t.pgSession.query.mockResolvedValue([result({})]);
      const missing = await request(app.getHttpServer()).get(`${route}?schema=public&table=nope`).expect(400);
      expect(missing.body.message).toBe("Table public.nope does not exist in database shop");
      catalogHas(["id"]);
      const sort = await request(app.getHttpServer()).get(`${route}?schema=public&table=users&sort=${encodeURIComponent('id"; --')}`).expect(400);
      expect(sort.body.message).toContain("does not exist in table public.users");
      catalogHas(["id"]);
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
      catalogHas(["id"], []);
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
      t.pgSession.query.mockResolvedValueOnce([result({})]).mockResolvedValueOnce([result({})]).mockResolvedValueOnce([result({})]).mockResolvedValueOnce([typeLookup]).mockResolvedValueOnce([result({})]);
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
      expect(sqlOf(t).slice(0, 3)).toEqual([
        "set statement_timeout = 30000",
        "set client_connection_check_interval = 1000",
        "begin",
      ]);
      expect(sqlOf(t).at(-1)).toBe("commit");
    });

    it("falls back to the OID when a type cannot be resolved", async () => {
      t.pgSession.script.mockResolvedValue([result({ fields: [{ name: "x", dataTypeID: 99999 }] })]);
      t.pgSession.query.mockResolvedValueOnce([result({})]).mockResolvedValueOnce([result({})]).mockResolvedValueOnce([result({})]).mockResolvedValueOnce([result({})]);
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

  describe("POST changes", () => {
    const route = "/databases/shop/explorer/changes";
    const setup = () => [result({}), result({}), result({})];

    type Col = [name: string, generated?: string, identity?: string];
    const plain: Col[] = [["id"], ["name"], ["bio"]];

    function queueCatalog(kind = "r", keys: string[] = ["id"], cols: Col[] = plain) {
      for (const r of setup()) t.pgSession.query.mockResolvedValueOnce([r]);
      t.pgSession.query
        .mockResolvedValueOnce([result({})])
        .mockResolvedValueOnce([result({ rows: cols.map(([name, generated = "", identity = ""]) => [name, kind, generated, identity]) })])
        .mockResolvedValueOnce([result({ rows: keys.map((k) => [k]) })]);
    }

    const written = () => t.pgSession.query.mock.calls.slice(6, -1).map(([text, values]) => [text, values]);
    const post = (body: object) => request(app.getHttpServer()).post(route).send({ schema: "public", table: "users", ...body });
    const ok = (rowCount: number, rows: (string | null)[][] = []) => [result({ rowCount, rows })];

    it("applies deletes, then updates, then inserts in one transaction and returns the undo body", async () => {
      queueCatalog();
      t.pgSession.query
        .mockResolvedValueOnce(ok(1, [["9", "Zed", null]]))
        .mockResolvedValueOnce(ok(1, [["Old"]]))
        .mockResolvedValueOnce(ok(1))
        .mockResolvedValueOnce(ok(1, [["11"]]))
        .mockResolvedValueOnce(ok(1, [["12"]]));
      const res = await post({
        inserts: [{ name: "Ann", bio: null }, {}],
        updates: [{ key: { id: "7" }, set: { name: "Bo" } }],
        deletes: [{ key: { id: "9" } }],
      }).expect(200);
      expect(res.headers["cache-control"]).toBe("no-store");
      expect(res.body).toEqual({
        updated: 1,
        inserted: 2,
        deleted: 1,
        undo: {
          schema: "public",
          table: "users",
          updates: [{ key: { id: "7" }, set: { name: "Old" } }],
          inserts: [{ id: "9", name: "Zed", bio: null }],
          deletes: [{ key: { id: "12" } }, { key: { id: "11" } }],
        },
      });
      expect(sqlOf(t).slice(0, 5)).toEqual([
        "set statement_timeout = 30000",
        "set client_connection_check_interval = 1000",
        "begin",
        "set local lock_timeout = 5000",
        expect.stringContaining("pg_catalog.pg_class"),
      ]);
      expect(t.pgSession.query.mock.calls[4]).toEqual([expect.any(String), ["public", "users"]]);
      expect(written()).toEqual([
        ['delete from "public"."users" where "id" = $1 returning "id", "name", "bio"', ["9"]],
        ['select "name" from "public"."users" where "id" = $1 for update', ["7"]],
        ['update "public"."users" set "name" = $1 where "id" = $2', ["Bo", "7"]],
        ['insert into "public"."users" ("name", "bio") values ($1, $2) returning "id"', ["Ann", null]],
        ['insert into "public"."users" default values returning "id"', []],
      ]);
      expect(sqlOf(t).at(-1)).toBe("commit");
    });

    it("undoes an update that changes a primary key column with the key after the update", async () => {
      queueCatalog("r", ["a", "b"], [["a"], ["b"], ["name"]]);
      t.pgSession.query.mockResolvedValueOnce(ok(1, [["1", "Old"]])).mockResolvedValueOnce(ok(1));
      const res = await post({ updates: [{ key: { a: "1", b: "2" }, set: { a: "10", name: "New" } }] }).expect(200);
      expect(res.body.undo).toEqual({
        schema: "public",
        table: "users",
        updates: [{ key: { a: "10", b: "2" }, set: { a: "1", name: "Old" } }],
        inserts: [],
        deletes: [],
      });
      expect(written()[0]).toEqual(['select "a", "name" from "public"."users" where "a" = $1 and "b" = $2 for update', ["1", "2"]]);
    });

    it("keeps null old values in the undo body", async () => {
      queueCatalog();
      t.pgSession.query.mockResolvedValueOnce(ok(1, [[null]])).mockResolvedValueOnce(ok(1));
      const res = await post({ updates: [{ key: { id: "1" }, set: { bio: "x" } }] }).expect(200);
      expect(res.body.undo.updates).toEqual([{ key: { id: "1" }, set: { bio: null } }]);
    });

    it("undoes a delete with an insert that leaves out stored generated columns and keeps identity ids", async () => {
      queueCatalog("r", ["id"], [["id", "", "a"], ["name"], ["upper_name", "s"]]);
      t.pgSession.query.mockResolvedValueOnce(ok(1, [["9", "zed", "ZED"]]));
      const res = await post({ deletes: [{ key: { id: "9" } }] }).expect(200);
      expect(written()[0]![0]).toBe('delete from "public"."users" where "id" = $1 returning "id", "name", "upper_name"');
      expect(res.body.undo.inserts).toEqual([{ id: "9", name: "zed" }]);
    });

    it("adds overriding system value to an insert naming a generated-always identity column", async () => {
      queueCatalog("r", ["id"], [["id", "", "a"], ["name"]]);
      t.pgSession.query.mockResolvedValueOnce(ok(1, [["5"]]));
      await post({ inserts: [{ id: "5", name: "x" }] }).expect(200);
      expect(written()[0]).toEqual([
        'insert into "public"."users" ("id", "name") overriding system value values ($1, $2) returning "id"',
        ["5", "x"],
      ]);
    });

    it("does not override a by-default identity column", async () => {
      queueCatalog("r", ["id"], [["id", "", "d"], ["name"]]);
      t.pgSession.query.mockResolvedValueOnce(ok(1, [["5"]]));
      await post({ inserts: [{ id: "5" }] }).expect(200);
      expect(written()[0]![0]).toBe('insert into "public"."users" ("id") values ($1) returning "id"');
    });

    it.each([
      [{ inserts: [{ upper_name: "X" }] }],
      [{ updates: [{ key: { id: "1" }, set: { upper_name: "X" } }] }],
    ])("rejects writing a stored generated column: %j", async (changes) => {
      queueCatalog("r", ["id"], [["id"], ["upper_name", "s"]]);
      const res = await post(changes).expect(400);
      expect(res.body.message).toBe("Column upper_name of table public.users is generated and cannot be written");
      expect(sqlOf(t).filter((text) => /^(insert|update|delete|select ")/.test(text))).toEqual([]);
    });

    it("posting the returned undo body reverses the save", async () => {
      queueCatalog();
      t.pgSession.query
        .mockResolvedValueOnce(ok(1, [["9", "Zed", null]]))
        .mockResolvedValueOnce(ok(1, [["Old"]]))
        .mockResolvedValueOnce(ok(1))
        .mockResolvedValueOnce(ok(1, [["11"]]));
      const first = await post({
        inserts: [{ name: "Ann" }],
        updates: [{ key: { id: "7" }, set: { name: "Bo" } }],
        deletes: [{ key: { id: "9" } }],
      }).expect(200);

      t.pgSession.query.mockClear();
      queueCatalog();
      t.pgSession.query
        .mockResolvedValueOnce(ok(1, [["11", "Ann", null]]))
        .mockResolvedValueOnce(ok(1, [["Bo"]]))
        .mockResolvedValueOnce(ok(1))
        .mockResolvedValueOnce(ok(1, [["9"]]));
      const second = await request(app.getHttpServer()).post(route).send(first.body.undo).expect(200);
      expect(written()).toEqual([
        ['delete from "public"."users" where "id" = $1 returning "id", "name", "bio"', ["11"]],
        ['select "name" from "public"."users" where "id" = $1 for update', ["7"]],
        ['update "public"."users" set "name" = $1 where "id" = $2', ["Old", "7"]],
        ['insert into "public"."users" ("id", "name", "bio") values ($1, $2, $3) returning "id"', ["9", "Zed", null]],
      ]);
      expect(second.body.undo.inserts).toEqual([{ id: "11", name: "Ann", bio: null }]);
    });

    it("rolls everything back when an update matches no row", async () => {
      queueCatalog();
      t.pgSession.query
        .mockResolvedValueOnce(ok(1, [["x"]]))
        .mockResolvedValueOnce(ok(1))
        .mockResolvedValueOnce(ok(0));
      const res = await post({
        updates: [
          { key: { id: "1" }, set: { name: "a" } },
          { key: { id: "2" }, set: { name: "b" } },
        ],
      }).expect(400);
      expect(res.body.message).toBe("A row you changed no longer exists (key id=2). Nothing was saved.");
      expect(sqlOf(t).at(-1)).toBe("rollback");
      expect(sqlOf(t)).not.toContain("commit");
    });

    it("rolls back when a delete matches no row", async () => {
      queueCatalog();
      t.pgSession.query.mockResolvedValueOnce([result({ command: "DELETE", rowCount: 0 })]);
      await request(app.getHttpServer())
        .post(route)
        .send({ schema: "public", table: "users", deletes: [{ key: { id: "1" } }] })
        .expect(400);
      expect(sqlOf(t).at(-1)).toBe("rollback");
    });

    it("rolls back when the old values collected for undo exceed the budget", async () => {
      queueCatalog();
      t.pgSession.query.mockResolvedValueOnce(ok(1, [["9", "x".repeat(600000), "y".repeat(400001)]]));
      const res = await post({ deletes: [{ key: { id: "9" } }] }).expect(400);
      expect(res.body.message).toBe("These rows are too large to change in one save. Save fewer rows at a time, or use the SQL editor.");
      expect(sqlOf(t).at(-1)).toBe("rollback");
      expect(sqlOf(t)).not.toContain("commit");
    });

    it("counts pre-update selects against the budget and caps their rows at 2", async () => {
      queueCatalog();
      t.pgSession.query.mockResolvedValueOnce(ok(1, [["z".repeat(1000001)]]));
      await post({ updates: [{ key: { id: "1" }, set: { bio: "x" } }] }).expect(400);
      expect(t.pgSession.query.mock.calls[6]![2]).toBe(2);
      expect(sqlOf(t)).not.toContain("commit");
    });

    it("rolls back a batch that runs past the deadline", async () => {
      queueCatalog();
      t.pgSession.query.mockResolvedValueOnce(ok(1, [["9", "a", null]]));
      const real = Date.now();
      const spy = jest.spyOn(Date, "now").mockImplementation(() => (sqlOf(t).some((text) => text.startsWith("delete")) ? real + 61000 : real));
      try {
        const res = await post({ deletes: [{ key: { id: "9" } }, { key: { id: "10" } }] }).expect(400);
        expect(res.body.message).toBe("This save took too long and was rolled back.");
      } finally {
        spy.mockRestore();
      }
      expect(sqlOf(t).at(-1)).toBe("rollback");
    });

    it("rolls back when an insert returns no row", async () => {
      queueCatalog();
      t.pgSession.query.mockResolvedValueOnce(ok(0));
      const res = await post({ inserts: [{ name: "x" }] }).expect(400);
      expect(res.body.message).toBe("A new row was not inserted (a trigger or rule on public.users skipped it). Nothing was saved.");
      expect(sqlOf(t).at(-1)).toBe("rollback");
    });

    it("keeps prototype-named columns in the undo body when the service gets them", async () => {
      queueCatalog("r", ["toString"], [["toString"], ["__proto__"], ["constructor"]]);
      t.pgSession.query
        .mockResolvedValueOnce(ok(1, [["old", "oldc"]]))
        .mockResolvedValueOnce(ok(1))
        .mockResolvedValueOnce(ok(1, [["k"]]));
      const body = JSON.parse(
        '{"schema":"public","table":"users","updates":[{"key":{"toString":"1"},"set":{"__proto__":"new","constructor":"c"}}],"inserts":[{"__proto__":"p"}]}',
      );
      const out = await app.get(ExplorerService).changes("shop", body);
      expect(JSON.stringify(out.undo)).toBe(
        '{"schema":"public","table":"users","updates":[{"key":{"toString":"1"},"set":{"__proto__":"old","constructor":"oldc"}}],"inserts":[],"deletes":[{"key":{"toString":"k"}}]}',
      );
      expect(written()[2]).toEqual(['insert into "public"."users" ("__proto__") values ($1) returning "toString"', ["p"]]);
    });

    it("answers a request whose prototype-named keys the global pipe strips with a clean 400 or a default-values insert", async () => {
      queueCatalog("r", ["id"], [["id"], ["toString"]]);
      const body = '{"schema":"public","table":"users","updates":[{"key":{"id":"1"},"set":{"toString":"n"}}]}';
      const res = await request(app.getHttpServer()).post(route).type("json").send(body).expect(400);
      expect(res.body.message).toBe("An update needs at least one column to set");
    });

    it("turns a PostgreSQL error into a 400 with its detail, rolling back", async () => {
      queueCatalog();
      t.pgSession.query.mockRejectedValueOnce(
        Object.assign(new Error("duplicate key value violates unique constraint"), {
          severity: "ERROR",
          code: "23505",
          detail: "Key (id)=(1) already exists.",
        }),
      );
      const res = await request(app.getHttpServer())
        .post(route)
        .send({ schema: "public", table: "users", inserts: [{ id: "1" }] })
        .expect(400);
      expect(res.body.message).toBe("duplicate key value violates unique constraint. Key (id)=(1) already exists.");
      expect(sqlOf(t).at(-1)).toBe("rollback");
    });

    it("answers a PostgreSQL error without detail with just the message", async () => {
      queueCatalog();
      t.pgSession.query.mockRejectedValueOnce(
        Object.assign(new Error("permission denied for table users"), { severity: "ERROR", code: "42501" }),
      );
      const res = await request(app.getHttpServer())
        .post(route)
        .send({ schema: "public", table: "users", inserts: [{ id: "1" }] })
        .expect(400);
      expect(res.body.message).toBe("permission denied for table users");
    });

    it("rejects a missing table, a view and a table without a primary key before writing", async () => {
      for (const r of setup()) t.pgSession.query.mockResolvedValueOnce([r]);
      t.pgSession.query.mockResolvedValueOnce([result({})]);
      const missing = await request(app.getHttpServer())
        .post(route)
        .send({ schema: "public", table: "nope", inserts: [{}] })
        .expect(400);
      expect(missing.body.message).toBe("Table public.nope does not exist in database shop");

      queueCatalog("v");
      const view = await request(app.getHttpServer()).post(route).send({ schema: "public", table: "users", inserts: [{}] }).expect(400);
      expect(view.body.message).toBe("public.users is a view and cannot be edited here");

      queueCatalog("r", []);
      const keyless = await request(app.getHttpServer()).post(route).send({ schema: "public", table: "users", inserts: [{}] }).expect(400);
      expect(keyless.body.message).toBe("Table public.users has no primary key, so its rows cannot be edited here");
      expect(sqlOf(t).filter((text) => /^(insert|update|delete)/.test(text))).toEqual([]);
    });

    it.each([
      [{ updates: [{ key: {}, set: { name: "x" } }] }, "primary key column id"],
      [{ updates: [{ key: { id: "1", name: "x" }, set: { name: "x" } }] }, "Column name is not a primary key column"],
      [{ updates: [{ key: { id: 1 }, set: { name: "x" } }] }, "primary key column id"],
      [{ updates: [{ key: { id: "1" }, set: {} }] }, "at least one column"],
      [{ updates: [{ key: { id: "1" }, set: { nope: "x" } }] }, "Column nope does not exist"],
      [{ updates: [{ key: { id: "1" }, set: { name: 5 } }] }, "column name must be text or null"],
      [{ inserts: [{ nope: "x" }] }, "Column nope does not exist"],
      [{ deletes: [{ key: { id: "1", extra: "2" } }] }, "Column extra is not a primary key column"],
    ])("validates every entry before the first write: %j", async (changes, message) => {
      queueCatalog();
      const res = await request(app.getHttpServer())
        .post(route)
        .send({ schema: "public", table: "users", deletes: [{ key: { id: "9" } }], ...changes })
        .expect(400);
      expect(res.body.message).toContain(message);
      expect(sqlOf(t).filter((text) => /^(insert|update|delete)/.test(text))).toEqual([]);
      expect(sqlOf(t).at(-1)).toBe("rollback");
    });

    it("rejects bodies the pipe can check without connecting", async () => {
      const many = Array.from({ length: 501 }, () => ({}));
      const bodies = [
        {},
        { schema: "public" },
        { schema: "public", table: "users" },
        { schema: "public", table: "users", inserts: [] },
        { schema: "public", table: "users", inserts: many },
        { schema: "public", table: "users", inserts: [{}], updates: Array.from({ length: 500 }, () => ({ key: {}, set: {} })) },
        { schema: "public", table: "users", inserts: "x" },
        { schema: "public", table: "users", inserts: [5] },
        { schema: "public", table: "users", inserts: [{}], extra: 1 },
      ];
      for (const body of bodies) await request(app.getHttpServer()).post(route).send(body).expect(400);
      expect(t.pgConnect).not.toHaveBeenCalled();
    });

    it("is behind the session guard and the origin check", async () => {
      const out = await createTestApp(false);
      await request(out.app.getHttpServer()).post(route).send({ schema: "public", table: "users", inserts: [{}] }).expect(401);
      expect(out.pgConnect).not.toHaveBeenCalled();
      await out.app.close();
      await request(app.getHttpServer())
        .post(route)
        .set("Origin", "https://evil.example")
        .send({ schema: "public", table: "users", inserts: [{}] })
        .expect(403);
      expect(t.pgConnect).not.toHaveBeenCalled();
    });
  });
});
