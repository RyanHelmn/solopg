import { expect, it } from "vitest";
import { formatCompact, rangeLabel } from "./format";

it("formats counts compactly", () => {
  expect(formatCompact(42)).toBe("42");
  expect(formatCompact(1200)).toBe("1.2k");
  expect(formatCompact(1000)).toBe("1k");
  expect(formatCompact(3_400_000)).toBe("3.4M");
});

it("describes the range on the page", () => {
  expect(rangeLabel({ offset: 0, count: 50, hasMore: true, estimate: 5000 })).toBe("1–50 of about 5k");
  expect(rangeLabel({ offset: 50, count: 50, hasMore: true, estimate: null })).toBe("51–100");
  expect(rangeLabel({ offset: 100, count: 12, hasMore: false, estimate: 5000 })).toBe("101–112");
  expect(rangeLabel({ offset: 0, count: 0, hasMore: false, estimate: null })).toBe("0 rows");
});
