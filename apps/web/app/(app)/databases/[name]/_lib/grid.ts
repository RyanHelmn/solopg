import { columnSizingFeature, columnResizingFeature, tableFeatures, type ReactTable } from "@tanstack/react-table";
import type { Cell } from "./types";

export const gridFeatures = tableFeatures({ columnSizingFeature, columnResizingFeature });

export type GridTable = ReactTable<typeof gridFeatures, Cell[]>;

export const ROW_HEIGHT = 32;
export const HEADER_HEIGHT = 34;
export const GUTTER_WIDTH = 44;

export type Position = { row: number; col: number };
