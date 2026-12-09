import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { EventEmitter } from "node:events";
import type { PgConnect, PgSession } from "./pg-connection.js";

const created: FakeClient[] = [];

class FakeQuery extends EventEmitter {
  constructor(readonly config: { text: string }) {
    super();
  }
}

class FakeClient extends EventEmitter {
  processID = 4242;
  secretKey = 99;
  connection = Object.assign(new EventEmitter(), { stream: { destroy: jest.fn() } });
  queries: FakeQuery[] = [];
  cancelled: [FakeClient, FakeQuery][] = [];
  endError: Error | undefined;

  constructor(readonly config: object) {
    super();
    created.push(this);
  }

  connect = jest.fn(async () => undefined);

  query(query: FakeQuery) {
    this.queries.push(query);
  }

  cancel(client: FakeClient, query: FakeQuery) {
    this.cancelled.push([client, query]);
  }

  end = jest.fn(async () => {
    if (this.endError) throw this.endError;
  });
}

jest.unstable_mockModule("pg", () => ({
  default: { Client: FakeClient, Query: FakeQuery },
}));

const { connectPg } = (await import("./pg-connection.js")) as { connectPg: PgConnect };

const credentials = { user: "shop", password: "secret", port: 5433, database: "shop" };
const field = { name: "n", dataTypeID: 23 };

describe("connectPg", () => {
  let session: PgSession;
  let client: FakeClient;

  beforeEach(async () => {
    created.length = 0;
    session = await connectPg(credentials);
    client = created[0]!;
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("connects to loopback with the given credentials and no TLS", () => {
    expect(client.config).toMatchObject({ host: "127.0.0.1", ssl: false, ...credentials });
    expect(client.connect).toHaveBeenCalledTimes(1);
  });

  it("counts rows past the cap without keeping them", async () => {
    const pending = session.script("select n from t", 2);
    const query = client.queries[0]!;
    const result = { command: "SELECT", rowCount: 4, fields: [field] };
    for (const n of ["1", "2", "3", "4"]) query.emit("row", [n], result);
    query.emit("end", result);
    const [only] = await pending;
    expect(only).toMatchObject({ command: "SELECT", rowCount: 4, rows: [["1"], ["2"]], truncated: true });
  });

  it("keeps only the optional row cap of a plain query but reports the real count", async () => {
    const pending = session.query("delete from t returning n", undefined, 2);
    const query = client.queries[0]!;
    const result = { command: "DELETE", rowCount: 3, fields: [field] };
    for (const n of ["1", "2", "3"]) query.emit("row", [n], result);
    query.emit("end", result);
    const [only] = await pending;
    expect(only).toMatchObject({ rowCount: 3, rows: [["1"], ["2"]], truncated: true });
  });

  it("returns one result per statement in a multi-statement script", async () => {
    const pending = session.script("select 1; select 2", 10);
    const query = client.queries[0]!;
    const first = { command: "SELECT", rowCount: 1, fields: [field] };
    const second = { command: "SELECT", rowCount: 1, fields: [field] };
    query.emit("row", ["1"], first);
    query.emit("row", ["2"], second);
    query.emit("end", [first, second]);
    const results = await pending;
    expect(results.map((r) => r.rows)).toEqual([[["1"]], [["2"]]]);
  });

  it("rejects when a statement fails mid-script", async () => {
    const pending = session.script("select 1; select 1/0", 10);
    const query = client.queries[0]!;
    query.emit("error", new Error("division by zero"));
    await expect(pending).rejects.toThrow("division by zero");
  });

  it("cancels the backend, destroys the socket and rejects when PostgreSQL does not answer", async () => {
    jest.useFakeTimers();
    const pending = session.script("select pg_sleep(100)", 10);
    const assertion = expect(pending).rejects.toThrow("PostgreSQL did not answer in time");
    await jest.advanceTimersByTimeAsync(35000);
    await assertion;
    const canceller = created[1]!;
    expect(canceller.config).toEqual(client.config);
    expect(canceller.cancelled).toEqual([[client, client.queries[0]]]);
    expect(client.connection.stream.destroy).toHaveBeenCalledTimes(1);
    expect(canceller.connection.stream.destroy).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(2000);
    expect(canceller.connection.stream.destroy).toHaveBeenCalledTimes(1);
  });

  it("still reports the timeout when the cancel itself fails", async () => {
    jest.useFakeTimers();
    jest.spyOn(FakeClient.prototype, "cancel").mockImplementation(() => {
      throw new Error("cancel failed");
    });
    const pending = session.query("select 1");
    const assertion = expect(pending).rejects.toThrow("PostgreSQL did not answer in time");
    await jest.advanceTimersByTimeAsync(35000);
    await assertion;
    expect(client.connection.stream.destroy).toHaveBeenCalledTimes(1);
    jest.restoreAllMocks();
  });

  it("does not time out an answered query", async () => {
    jest.useFakeTimers();
    const pending = session.query("select 1");
    client.queries[0]!.emit("end", { command: "SELECT", rowCount: 0, fields: [] });
    await pending;
    await jest.advanceTimersByTimeAsync(40000);
    expect(created).toHaveLength(1);
    expect(client.connection.stream.destroy).not.toHaveBeenCalled();
  });

  it("ends the client, and end() does not throw after the socket was destroyed", async () => {
    await session.end();
    expect(client.end).toHaveBeenCalledTimes(1);
    client.endError = new Error("socket destroyed");
    await expect(session.end()).resolves.toBeUndefined();
  });
});
