import { expect, it } from "vitest";
import { toCsv } from "./csv";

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
