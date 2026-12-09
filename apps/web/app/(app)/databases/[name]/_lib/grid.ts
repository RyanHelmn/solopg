import { columnSizingFeature, columnResizingFeature, tableFeatures, type ReactTable } from "@tanstack/react-table";
import { isJsonType } from "./column-types";
import type { RowMeta } from "./grid-data";
import type { Cell, Column } from "./types";

export const gridFeatures = tableFeatures({ columnSizingFeature, columnResizingFeature });

export type GridTable = ReactTable<typeof gridFeatures, Cell[]>;

export const ROW_HEIGHT = 32;
export const HEADER_HEIGHT = 34;
export const CHECK_WIDTH = 36;

const CHAR_WIDTH = 7.5;
const CELL_PADDING = 24;

export type Position = { row: number; col: number };

export type Cursor = Position & { mode: "selected" | "editing" | "viewing"; initial: string };

export type GridEdit = {
  meta: RowMeta[];
  nullable: boolean[];
  ticked: string[];
  onCommit: (row: number, col: number, value: Cell) => void;
  onTick: (id: string, checked: boolean) => void;
  onTickAll: (checked: boolean) => void;
};

export function isExpandable(column: Column, value: Cell, width: number) {
  if (value === null) return false;
  return isJsonType(column.type) || value.includes("\n") || value.length * CHAR_WIDTH > width - CELL_PADDING;
}
