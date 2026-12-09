import { expect, it } from "vitest";
import { errorLocation } from "./position";

it("maps a 1-based position to line and column", () => {
  const doc = "select 1;\nselect * frm t;";
  expect(errorLocation(doc, 0, 1)).toEqual({ offset: 0, line: 1, column: 1 });
  expect(errorLocation(doc, 0, 17)).toEqual({ offset: 16, line: 2, column: 7 });
});

it("maps a position relative to a selection back into the document", () => {
  const doc = "select 1;\nselect * frm t;";
  const from = doc.indexOf("select *");
  const location = errorLocation(doc, from, 10);
  expect(location).toEqual({ offset: from + 9, line: 2, column: 10 });
  expect(doc.slice(location.offset, location.offset + 3)).toBe("frm");
});

it("clamps a position past the end of the document", () => {
  expect(errorLocation("abc", 0, 99)).toEqual({ offset: 3, line: 1, column: 4 });
});
