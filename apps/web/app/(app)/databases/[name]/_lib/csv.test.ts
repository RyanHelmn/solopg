import { expect, it } from "vitest";
import { toCsv } from "./csv";

const cells = (values: string[]) => toCsv([{ name: "v", type: "text" }], values.map((value) => [value])).split("\r\n").slice(1);

it("quotes commas, quotes and newlines and leaves null empty", () => {
  const csv = toCsv(
    [
      { name: "id", type: "integer" },
      { name: "note, long", type: "text" },
    ],
    [
      ["1", 'say "hi"'],
      ["2", "line one\nline two"],
      ["3", null],
      ["4", ""],
    ],
  );
  expect(csv).toBe('id,"note, long"\r\n1,"say ""hi"""\r\n2,"line one\nline two"\r\n3,\r\n4,');
});

it("writes only the header for no rows", () => {
  expect(toCsv([{ name: "id", type: "integer" }], [])).toBe("id");
});

it("prefixes cells that a spreadsheet would run as formulas", () => {
  expect(cells(["=1+1", "+cmd", "-cmd", "@SUM(A1)", "\tx", "\rx", "-", "+"])).toEqual([
    "'=1+1",
    "'+cmd",
    "'-cmd",
    "'@SUM(A1)",
    "'\tx",
    '"\'\rx"',
    "'-",
    "'+",
  ]);
});

it("quotes a prefixed cell that also needs quoting", () => {
  expect(cells(['=HYPERLINK("x","y")'])).toEqual([`"'=HYPERLINK(""x"",""y"")"`]);
});

it("leaves plain numeric literals alone", () => {
  expect(cells(["-12.5", "+3", "-0.5", ".5", "1e5", "-1.5E-3", "12", "-1-2"])).toEqual([
    "-12.5",
    "+3",
    "-0.5",
    ".5",
    "1e5",
    "-1.5E-3",
    "12",
    "'-1-2",
  ]);
});
