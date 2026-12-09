import { columnSizingFeature, columnResizingFeature, tableFeatures, type ReactTable } from "@tanstack/react-table";
import { isJsonType, type Option } from "./column-types";
import type { RowMeta } from "./grid-data";
import type { Cell, Column } from "./types";

export const gridFeatures = tableFeatures({ columnSizingFeature, columnResizingFeature });

export type GridTable = ReactTable<typeof gridFeatures, Cell[]>;

export const ROW_HEIGHT = 32;
export const HEADER_HEIGHT = 34;
export const CHECK_WIDTH = 36;

export type Position = { row: number; col: number };

export type Cursor = Position & { id: string | null; mode: "selected" | "editing" | "viewing"; initial: string; tabbed: boolean };

export type GridEdit = {
  locked: boolean;
  meta: RowMeta[];
  nullable: boolean[];
  readOnly: boolean[];
  options: (Option[] | null)[];
  ticked: string[];
  onCommit: (row: number, col: number, value: Cell) => void;
  onTick: (id: string, checked: boolean) => void;
  onTickAll: (checked: boolean) => void;
};

export function tabStop(from: Position, last: Position, step: 1 | -1): Position | null {
  if (step === 1) {
    if (from.col < last.col) return { row: from.row, col: from.col + 1 };
    return from.row < last.row ? { row: from.row + 1, col: 0 } : null;
  }
  if (from.col > 0) return { row: from.row, col: from.col - 1 };
  return from.row > 0 ? { row: from.row - 1, col: last.col } : null;
}

export function opensPopover(column: Column, value: Cell, truncated: boolean) {
  return isJsonType(column.type) || (value !== null && (value.includes("\n") || truncated));
}

export function isExpandable(column: Column, value: Cell, truncated: boolean) {
  return value !== null && opensPopover(column, value, truncated);
}
