"use client";

import { createColumnHelper, useTable } from "@tanstack/react-table";
import { useVirtualizer } from "@tanstack/react-virtual";
import { LoaderCircleIcon } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { defaultColumnWidth } from "../_lib/column-types";
import { GUTTER_WIDTH, HEADER_HEIGHT, ROW_HEIGHT, gridFeatures, type Position } from "../_lib/grid";
import type { Cell, Column, Sort } from "../_lib/types";
import { CellViewer } from "./cell-viewer";
import { GridHeader } from "./grid-header";
import { GridRow } from "./grid-row";

type Props = {
  columns: Column[];
  rows: Cell[][];
  sort?: Sort | null;
  onSort?: (column: string) => void;
  onEndReached?: () => void;
  loadingMore?: boolean;
  hasMore?: boolean;
  resetKey?: string | number;
  emptyMessage?: string;
  ariaLabel: string;
};

const helper = createColumnHelper<typeof gridFeatures, Cell[]>();
const END_THRESHOLD = 20;
const PAGE_STEP = 10;

export function DataGrid(props: Props) {
  const key = `${props.resetKey ?? ""}\n${props.columns.map((column) => `${column.name}:${column.type}`).join("\n")}`;
  return <Grid key={key} {...props} />;
}

function Grid({ columns, rows, sort = null, onSort, onEndReached, loadingMore = false, hasMore = false, emptyMessage = "No rows", ariaLabel }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const gridId = useId();
  const [selected, setSelected] = useState<Position | null>(null);
  const [viewing, setViewing] = useState(false);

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
  const width = GUTTER_WIDTH + table.getTotalSize();

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 12,
    scrollMargin: HEADER_HEIGHT,
    scrollPaddingStart: HEADER_HEIGHT,
  });
  const items = virtualizer.getVirtualItems();
  const lastIndex = items.at(-1)?.index ?? -1;

  useEffect(() => {
    if (rows.length > 0 && lastIndex >= rows.length - END_THRESHOLD) onEndReached?.();
  }, [lastIndex, rows.length, onEndReached]);

  const cellId = (row: number, col: number) => `${gridId}-r${row}-c${col}`;
  const active = selected && selected.row < rows.length && selected.col < columns.length ? selected : null;

  useEffect(() => {
    if (selected) {
      document
        .getElementById(`${gridId}-r${selected.row}-c${selected.col}`)
        ?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
    }
  }, [selected, gridId]);

  const select = (row: number, col: number) => {
    setSelected({ row, col });
    virtualizer.scrollToIndex(row, { align: "auto" });
  };

  const close = () => {
    setViewing(false);
    scrollRef.current?.focus();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") return setViewing(false);
    if (rows.length === 0) return;
    if (event.key === "Enter") {
      if (active) setViewing(true);
      return event.preventDefault();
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
        aria-rowcount={hasMore ? -1 : rows.length + 1}
        aria-colcount={columns.length + 1}
        aria-activedescendant={active ? cellId(active.row, active.col) : undefined}
        tabIndex={0}
        onKeyDown={onKeyDown}
        className="min-w-0 flex-1 overflow-auto outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        style={{ scrollPaddingTop: HEADER_HEIGHT, scrollPaddingLeft: GUTTER_WIDTH }}
      >
        <div className="min-w-full" style={{ width }}>
          <GridHeader table={table} columns={columns} sort={sort} onSort={onSort} />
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
                  selectedCol={active?.row === item.index ? active.col : null}
                  cellId={cellId}
                  onSelect={(row, col) => {
                    select(row, col);
                    setViewing(true);
                  }}
                />
              ))}
            </div>
          )}
          {loadingMore && (
            <div role="status" className="sticky left-0 flex w-fit items-center gap-2 px-4 py-2 text-xs text-muted-foreground">
              <LoaderCircleIcon className="size-3.5 animate-spin" aria-hidden />
              Loading more rows
            </div>
          )}
        </div>
      </div>
      {viewing && active && <CellViewer column={columns[active.col]} value={rows[active.row][active.col]} onClose={close} />}
    </div>
  );
}
