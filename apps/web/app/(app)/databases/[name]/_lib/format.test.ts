import { expect, it } from "vitest";
import { formatCompact, rowsStatus } from "./format";

it("formats counts compactly", () => {
  expect(formatCompact(42)).toBe("42");
  expect(formatCompact(1200)).toBe("1.2k");
  expect(formatCompact(1000)).toBe("1k");
  expect(formatCompact(3_400_000)).toBe("3.4M");
});

it("describes how many rows are loaded", () => {
  expect(rowsStatus({ loaded: 300, hasMore: true, estimate: 12_400 })).toBe("Showing 300 of about 12.4k rows");
  expect(rowsStatus({ loaded: 300, hasMore: true, estimate: null })).toBe("Showing 300 rows");
  expect(rowsStatus({ loaded: 42, hasMore: false, estimate: 40 })).toBe("All 42 rows");
});
