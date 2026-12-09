import { expect, it } from "vitest";
import { formatJsonText, jsonError } from "./json-format";

it("indents nested structures", () => {
  expect(formatJsonText('{"a":1,"b":[2,{"c":null}]}')).toBe(
    '{\n  "a": 1,\n  "b": [\n    2,\n    {\n      "c": null\n    }\n  ]\n}',
  );
});

it("leaves big integers and trailing zeros untouched", () => {
  expect(formatJsonText('{"id": 12345678901234567890, "price":1.10, "n":1e400}')).toBe(
    '{\n  "id": 12345678901234567890,\n  "price": 1.10,\n  "n": 1e400\n}',
  );
});

it("keeps empty objects and arrays on one line", () => {
  expect(formatJsonText('{"a":{},"b":[ ],"c":{ }}')).toBe('{\n  "a": {},\n  "b": [],\n  "c": {}\n}');
});

it("does not touch braces, quotes, commas and escapes inside strings", () => {
  const input = '{"s":"a{b}[c],d: \\"e\\" \\\\","t":"x  y"}';
  expect(formatJsonText(input)).toBe('{\n  "s": "a{b}[c],d: \\"e\\" \\\\",\n  "t": "x  y"\n}');
});

it("returns text that does not balance unchanged", () => {
  for (const text of ['{"a":1', '{"a":1}}', "[1,2}", '{"a":"b', "plain text", "12345678901234567890", '"just a string"']) {
    expect(formatJsonText(text)).toBe(text);
  }
});

it("reports whether text is valid JSON", () => {
  expect(jsonError('{"a":1}')).toBeNull();
  expect(jsonError("[1,")).toEqual(expect.any(String));
  expect(jsonError("")).toEqual(expect.any(String));
});
