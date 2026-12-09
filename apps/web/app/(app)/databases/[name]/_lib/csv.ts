import type { Cell, Column } from "./types";

function field(value: Cell) {
  if (value === null) return "";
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
  URL.revokeObjectURL(url);
}
