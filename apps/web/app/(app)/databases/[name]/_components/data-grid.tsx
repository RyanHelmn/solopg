"use client";

import { createColumnHelper, useTable } from "@tanstack/react-table";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { defaultColumnWidth } from "../_lib/column-types";
import { CHECK_WIDTH, HEADER_HEIGHT, ROW_HEIGHT, gridFeatures, isExpandable, opensPopover, type Cursor, type GridEdit, type Position } from "../_lib/grid";
import type { Cell, Column, Sort } from "../_lib/types";
import { GridHeader } from "./grid-header";
import { GridRow } from "./grid-row";

type Props = {
  columns: Column[];
  rows: Cell[][];
  sort?: Sort | null;
  onSort?: (column: string) => void;
  edit?: GridEdit | null;
  resetKey?: string | number;
  emptyMessage?: string;
  ariaLabel: string;
};

const helper = createColumnHelper<typeof gridFeatures, Cell[]>();
const PAGE_STEP = 10;

export function DataGrid(props: Props) {
  const key = `${props.resetKey ?? ""}\n${props.columns.map((column) => `${column.name}:${column.type}`).join("\n")}`;
  return <Grid key={key} {...props} />;
}

function Grid({ columns, rows, sort = null, onSort, edit = null, emptyMessage = "No rows", ariaLabel }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const gridId = useId();
  const [cursor, setCursor] = useState<Cursor | null>(null);

  const columnDefs = useMemo(
    () =>
      helper.columns(
        columns.map((column, index) =>
          helper.accessor((row) => row[index], {
            id: `c${index}`,
            size: defaultColumnWidth(column.type),
            minSize: 60,
            maxSize: 1200,
          }),
        ),
      ),
    [columns],
  );
  const table = useTable({ features: gridFeatures, columns: columnDefs, data: rows, columnResizeMode: "onChange" });
  const widths = table.getAllLeafColumns().map((column) => column.getSize());
  const width = (edit ? CHECK_WIDTH : 0) + table.getTotalSize();

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 12,
    scrollMargin: HEADER_HEIGHT,
    scrollPaddingStart: HEADER_HEIGHT,
  });
  const items = virtualizer.getVirtualItems();

  const cellId = (row: number, col: number) => `${gridId}-r${row}-c${col}`;
  const cursorRow = cursor === null ? -1 : cursor.id !== null && edit ? edit.meta.findIndex((meta) => meta.id === cursor.id) : cursor.row;
  const active = cursor && cursorRow >= 0 && cursorRow < rows.length && cursor.col < columns.length ? { ...cursor, row: cursorRow } : null;
  const activeRow = active?.row;
  const activeCol = active?.col;

  useEffect(() => {
    if (activeRow !== undefined && activeCol !== undefined) {
      document.getElementById(`${gridId}-r${activeRow}-c${activeCol}`)?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
    }
  }, [activeRow, activeCol, gridId]);

  const place = (row: number, col: number, mode: Cursor["mode"], initial = "") =>
    setCursor({ row, col, mode, initial, id: edit?.meta[row]?.id ?? null });

  const select = (row: number, col: number) => {
    place(row, col, "selected");
    virtualizer.scrollToIndex(row, { align: "auto" });
  };

  const canEdit = (row: number) => edit !== null && !edit.locked && edit.meta[row]?.kind !== "deleted";

  const truncatedAt = (row: number, col: number) => {
    const element = document.getElementById(cellId(row, col))?.querySelector("[data-value]");
    return element ? element.scrollWidth > element.clientWidth : false;
  };

  const startEdit = (row: number, col: number, initial: string) => {
    if (!canEdit(row)) return;
    place(row, col, opensPopover(columns[col], rows[row][col], truncatedAt(row, col)) ? "viewing" : "editing", initial);
  };

  const finish = (value: Cell | undefined, refocus: boolean) => {
    if (active && value !== undefined && !edit?.locked) edit?.onCommit(active.row, active.col, value);
    setCursor(active && { ...active, mode: "selected" });
    if (refocus) scrollRef.current?.focus();
  };

  const setViewing = (open: boolean) => {
    setCursor(active && { ...active, mode: open ? "viewing" : "selected" });
    if (!open) scrollRef.current?.focus();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.target !== event.currentTarget || rows.length === 0) return;
    const expandable =
      active !== null && isExpandable(columns[active.col], rows[active.row][active.col], truncatedAt(active.row, active.col));
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (!active) return;
      if (event.key === "Enter" && canEdit(active.row)) startEdit(active.row, active.col, rows[active.row][active.col] ?? "");
      else if (expandable) setViewing(true);
      return;
    }
    if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      if (active && canEdit(active.row)) {
        event.preventDefault();
        startEdit(active.row, active.col, event.key);
      }
      return;
    }
    const current = active ?? { row: 0, col: 0 };
    const last = { row: rows.length - 1, col: columns.length - 1 };
    const moves: Record<string, Position> = {
      ArrowDown: { row: Math.min(current.row + 1, last.row), col: current.col },
      ArrowUp: { row: Math.max(current.row - 1, 0), col: current.col },
      ArrowRight: { row: current.row, col: Math.min(current.col + 1, last.col) },
      ArrowLeft: { row: current.row, col: Math.max(current.col - 1, 0) },
      PageDown: { row: Math.min(current.row + PAGE_STEP, last.row), col: current.col },
      PageUp: { row: Math.max(current.row - PAGE_STEP, 0), col: current.col },
      Home: { row: event.ctrlKey || event.metaKey ? 0 : current.row, col: 0 },
      End: { row: event.ctrlKey || event.metaKey ? last.row : current.row, col: last.col },
    };
    const next = moves[event.key];
    if (!next) return;
    event.preventDefault();
    if (active) select(next.row, next.col);
    else select(0, 0);
  };

  return (
    <div className="flex h-full min-h-0 min-w-0">
      <div
        ref={scrollRef}
        role="grid"
        aria-label={ariaLabel}
        aria-rowcount={rows.length + 1}
        aria-colcount={columns.length + (edit ? 1 : 0)}
        aria-activedescendant={active ? cellId(active.row, active.col) : undefined}
        tabIndex={0}
        onKeyDown={onKeyDown}
        className="min-w-0 flex-1 overflow-auto outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        style={{ scrollPaddingTop: HEADER_HEIGHT, scrollPaddingLeft: edit ? CHECK_WIDTH : 0 }}
      >
        <div className="min-w-full" style={{ width }}>
          <GridHeader table={table} columns={columns} sort={sort} onSort={onSort} edit={edit} />
          {rows.length === 0 ? (
            <div role="row">
              <div role="gridcell" className="sticky left-0 w-fit px-4 py-8 text-sm text-muted-foreground">
                {emptyMessage}
              </div>
            </div>
          ) : (
            <div role="rowgroup" className="relative" style={{ height: virtualizer.getTotalSize(), width }}>
              {items.map((item) => (
                <GridRow
                  key={item.index}
                  widths={widths}
                  columns={columns}
                  row={rows[item.index]}
                  index={item.index}
                  start={item.start - HEADER_HEIGHT}
                  width={width}
                  cursor={active?.row === item.index ? active : null}
                  edit={edit}
                  cellId={cellId}
                  onSelect={select}
                  onEdit={(row, col) => startEdit(row, col, rows[row][col] ?? "")}
                  onFinish={finish}
                  onViewChange={setViewing}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
