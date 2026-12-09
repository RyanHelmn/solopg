import type { Cell, Column } from "./types";

const FORMULA_START = /^[=+\-@\t\r]/;
const NUMERIC_LITERAL = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;

function field(cell: Cell) {
  if (cell === null) return "";
  const value = FORMULA_START.test(cell) && !NUMERIC_LITERAL.test(cell) ? `'${cell}` : cell;
  return /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

export function toCsv(columns: Column[], rows: Cell[][]) {
  const header = columns.map((column) => field(column.name));
  return [header, ...rows.map((row) => row.map(field))].map((line) => line.join(",")).join("\r\n");
}

export function downloadCsv(filename: string, csv: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
