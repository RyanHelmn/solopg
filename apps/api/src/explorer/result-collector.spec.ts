import { describe, expect, it } from "@jest/globals";
import { ResultCollector } from "./result-collector.js";

const fields = [{ name: "id", dataTypeID: 23 }];

describe("ResultCollector", () => {
  it("keeps rows up to the cap, counts the rest and flags truncation", () => {
    const collector = new ResultCollector(2);
    const result = { command: "SELECT", rowCount: 5, fields };
    for (let i = 0; i < 5; i++) collector.onRow(result, [String(i)]);
    expect(collector.finish(result)).toEqual([
      { command: "SELECT", rowCount: 5, fields, rows: [["0"], ["1"]], truncated: true },
    ]);
  });

  it("separates rows by statement and drops results without a command", () => {
    const collector = new ResultCollector(10);
    const first = { command: "UPDATE", rowCount: 1, fields };
    const second = { command: "SELECT", rowCount: 1, fields };
    const empty = { command: null, rowCount: null, fields: [] };
    collector.onRow(first, ["1"]);
    collector.onRow(second, ["2"]);
    const results = collector.finish([first, second, empty]);
    expect(results.map((r) => [r.command, r.rows, r.truncated])).toEqual([
      ["UPDATE", [["1"]], false],
      ["SELECT", [["2"]], false],
    ]);
  });

  it("reports a null row count for statements that have none", () => {
    const collector = new ResultCollector(10);
    expect(collector.finish({ command: "CREATE", rowCount: null, fields: [] })[0].rowCount).toBeNull();
  });
});
