import { expect, it } from "vitest";
import { invalidReason } from "./value-check";

it("accepts whole numbers in range and refuses text, decimals, blanks and overflow", () => {
  expect(invalidReason("integer", " -42 ")).toBeNull();
  expect(invalidReason("bigint", "9223372036854775807")).toBeNull();
  expect(invalidReason("integer", "er")).toBe("Enter a whole number");
  expect(invalidReason("integer", "1.5")).toBe("Enter a whole number");
  expect(invalidReason("integer", "")).toBe("Enter a whole number");
  expect(invalidReason("integer", "2147483648")).toBe("Out of range for integer");
  expect(invalidReason("smallint", "-32769")).toBe("Out of range for smallint");
});

it("accepts decimals, exponents and the special float values", () => {
  for (const value of ["1", "-1.50", ".5", "1e-3", "NaN", "-Infinity"]) expect(invalidReason("numeric(10,2)", value)).toBeNull();
  expect(invalidReason("double precision", "1,5")).toBe("Enter a number");
  expect(invalidReason("real", "abc")).toBe("Enter a number");
});

it("checks UUIDs and leaves other types and arrays alone", () => {
  expect(invalidReason("uuid", "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11")).toBeNull();
  expect(invalidReason("uuid", "{A0EEBC999C0B4EF8BB6D6BB9BD380A11}")).toBeNull();
  expect(invalidReason("uuid", "a0eebc99")).toBe("Enter a UUID");
  expect(invalidReason("text", "er")).toBeNull();
  expect(invalidReason("integer[]", "{1,2}")).toBeNull();
  expect(invalidReason("money", "$1,000.00")).toBeNull();
});
