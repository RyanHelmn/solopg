"use client";

import { createColumnHelper, useTable } from "@tanstack/react-table";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { defaultColumnWidth } from "../_lib/column-types";
import { fittedWidth } from "../_lib/fit-width";
import { CHECK_WIDTH, HEADER_HEIGHT, ROW_HEIGHT, gridFeatures, isExpandable, opensPopover, tabStop, type Cursor, type GridEdit, type Position } from "../_lib/grid";
import type { Cell, Column, Sort } from "../_lib/types";
import { GridHeader } from "./grid-header";
import { GridRow } from "./grid-row";

type Props = {
  columns: Column[];
  rows: Cell[][];
  sort?: Sort | null;
  onSort?: (column: string) => void;
  edit?: GridEdit | null;
  links?: boolean[];
  onFollow?: (col: number, value: string) => void;
  resetKey?: string | number;
  emptyMessage?: string;
  ariaLabel: string;
};

const helper = createColumnHelper<typeof gridFeatures, Cell[]>();
const PAGE_STEP = 10;
const INITIAL_FIT_CAP = 400;

export function DataGrid(props: Props) {
  const key = `${props.resetKey ?? ""}\n${props.columns.map((column) => `${column.name}:${column.type}`).join("\n")}`;
  const scrollLeft = useRef(0);
  return <Grid key={key} {...props} scrollLeft={scrollLeft} />;
}

function Grid({ columns, rows, sort = null, onSort, edit = null, links, onFollow, emptyMessage = "No rows", ariaLabel, scrollLeft }: Props & { scrollLeft: RefObject<number> }) {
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

  const fitted = useRef(false);
  const restored = useRef(false);
  useLayoutEffect(() => {
    if (restored.current || !fitted.current || !scrollRef.current) return;
    restored.current = true;
    scrollRef.current.scrollLeft = scrollLeft.current;
  });
  useLayoutEffect(() => {
    const grid = scrollRef.current;
    if (fitted.current || !grid?.querySelector("[role=gridcell] [data-value]")) return;
    fitted.current = true;
    table.setColumnSizing(
      Object.fromEntries(
        columns.map((column, index) => [
          `c${index}`,
          Math.max(defaultColumnWidth(column.type), Math.min(fittedWidth(grid, index + (edit ? 2 : 1)), INITIAL_FIT_CAP)),
        ]),
      ),
    );
  });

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

  const place = (row: number, col: number, mode: Cursor["mode"], initial = "", tabbed = false) =>
    setCursor({ row, col, mode, initial, tabbed, id: edit?.meta[row]?.id ?? null });

  const select = (row: number, col: number) => {
    place(row, col, "selected");
    virtualizer.scrollToIndex(row, { align: "auto" });
  };

  const canEdit = (row: number, col: number) => {
    const kind = edit?.meta[row]?.kind;
    return edit !== null && !edit.locked && kind !== undefined && kind !== "deleted" && !edit.readOnly[col];
  };

  const truncatedAt = (row: number, col: number) => {
    const element = document.getElementById(cellId(row, col))?.querySelector("[data-value]");
    return element ? element.scrollWidth > element.clientWidth : false;
  };

  const startEdit = (row: number, col: number, initial: string) => {
    if (!canEdit(row, col)) return;
    const inPlace = edit?.options[col] || !opensPopover(columns[col], rows[row][col], truncatedAt(row, col));
    place(row, col, inPlace ? "editing" : "viewing", initial);
  };

  const last = { row: rows.length - 1, col: columns.length - 1 };

  const finish = (value: Cell | undefined, refocus: boolean, step?: 1 | -1) => {
    if (active && value !== undefined && !edit?.locked) edit?.onCommit(active.row, active.col, value);
    let next = active && step ? tabStop(active, last, step) : null;
    while (next && step && !canEdit(next.row, next.col)) next = tabStop(next, last, step);
    if (next && (edit?.options[next.col] || !opensPopover(columns[next.col], rows[next.row][next.col], truncatedAt(next.row, next.col))))
      place(next.row, next.col, "editing", rows[next.row][next.col] ?? "", true);
    else if (next) select(next.row, next.col);
    else setCursor(active && { ...active, mode: "selected" });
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
      if (event.key === "Enter" && canEdit(active.row, active.col)) startEdit(active.row, active.col, rows[active.row][active.col] ?? "");
      else if (expandable) setViewing(true);
      return;
    }
    if (event.key === "Tab") {
      const next = active && tabStop(active, last, event.shiftKey ? -1 : 1);
      if (!next) return;
      event.preventDefault();
      select(next.row, next.col);
      return;
    }
    if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      if (active && canEdit(active.row, active.col)) {
        event.preventDefault();
        startEdit(active.row, active.col, event.key);
      }
      return;
    }
    const current = active ?? { row: 0, col: 0 };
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
        onScroll={(event) => {
          if (restored.current) scrollLeft.current = event.currentTarget.scrollLeft;
        }}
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
                  canEdit={canEdit}
                  links={links}
                  onFollow={onFollow}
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
