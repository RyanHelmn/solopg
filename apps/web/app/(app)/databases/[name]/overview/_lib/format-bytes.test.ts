import { expect, it } from "vitest";
import { formatBytes } from "./format-bytes";

it("formats sizes", () => {
  expect(formatBytes(512)).toBe("512 bytes");
  expect(formatBytes(45_613_056)).toBe("43.5 MB");
  expect(formatBytes(8 * 1024 ** 3)).toBe("8 GB");
});
