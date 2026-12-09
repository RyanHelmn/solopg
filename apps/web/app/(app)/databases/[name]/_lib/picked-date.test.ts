import { expect, it } from "vitest";
import { applyPickedDate, pickerKind, toPickerValue } from "./picked-date";

it("keeps the fraction and the offset the text already had", () => {
  expect(applyPickedDate("2026-12-09 10:30:05.412732+00", "2027-01-02T03:04:05", "datetime")).toBe("2027-01-02 03:04:05.412732+00");
  expect(applyPickedDate("2026-12-09 10:30:05+05:30", "2027-01-02T03:04:05", "datetime")).toBe("2027-01-02 03:04:05+05:30");
  expect(applyPickedDate("2026-12-09 10:30:05.5", "2027-01-02T03:04:05", "datetime")).toBe("2027-01-02 03:04:05.5");
});

it("adds no fraction or offset when there was none", () => {
  expect(applyPickedDate("2026-12-09 10:30:05", "2027-01-02T03:04:05", "datetime")).toBe("2027-01-02 03:04:05");
});

it("fills in the seconds when the browser leaves them out", () => {
  expect(applyPickedDate("2026-12-09 10:30:05", "2027-01-02T03:04", "datetime")).toBe("2027-01-02 03:04:00");
});

it("replaces a date wholesale", () => {
  expect(applyPickedDate("2026-12-09", "2027-01-02", "date")).toBe("2027-01-02");
  expect(applyPickedDate("", "2027-01-02", "date")).toBe("2027-01-02");
});

it("writes plain text when the old text cannot be parsed", () => {
  expect(applyPickedDate("infinity", "2027-01-02T03:04:05", "datetime")).toBe("2027-01-02 03:04:05");
  expect(applyPickedDate("0044-03-15 10:00:00 BC", "2027-01-02T03:04:05", "datetime")).toBe("2027-01-02 03:04:05");
  expect(applyPickedDate("", "2027-01-02T03:04:05", "datetime")).toBe("2027-01-02 03:04:05");
  expect(applyPickedDate("infinity", "2027-01-02", "date")).toBe("2027-01-02");
});

it("leaves the text alone when nothing was picked", () => {
  expect(applyPickedDate("2026-12-09", "", "date")).toBe("2026-12-09");
});

it("offers a picker only for date and timestamp columns", () => {
  expect(pickerKind("date")).toBe("date");
  expect(pickerKind("timestamp without time zone")).toBe("datetime");
  expect(pickerKind("timestamp with time zone")).toBe("datetime");
  expect(pickerKind("time without time zone")).toBeNull();
  expect(pickerKind("time with time zone")).toBeNull();
  expect(pickerKind("interval")).toBeNull();
  expect(pickerKind("date[]")).toBeNull();
  expect(pickerKind("text")).toBeNull();
});

it("starts the picker at the current value when it can be read, else empty", () => {
  expect(toPickerValue("2026-12-09", "date")).toBe("2026-12-09");
  expect(toPickerValue("2026-12-09 10:30:05.4+00", "datetime")).toBe("2026-12-09T10:30:05");
  expect(toPickerValue("infinity", "datetime")).toBe("");
  expect(toPickerValue("", "date")).toBe("");
});
