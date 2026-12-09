import { cn } from "@/lib/utils";
import { isNumericType } from "../_lib/column-types";
import { GUTTER_WIDTH, ROW_HEIGHT } from "../_lib/grid";
import type { Cell, Column } from "../_lib/types";

type Props = {
  widths: number[];
  columns: Column[];
  row: Cell[];
  index: number;
  start: number;
  width: number;
  selectedCol: number | null;
  cellId: (row: number, col: number) => string;
  onSelect: (row: number, col: number) => void;
};

export function GridRow({ widths, columns, row, index, start, width, selectedCol, cellId, onSelect }: Props) {
  return (
    <div
      role="row"
      aria-rowindex={index + 2}
      className="group absolute top-0 left-0 flex border-b hover:bg-muted/60"
      style={{ height: ROW_HEIGHT, width, transform: `translateY(${start}px)` }}
    >
      <div
        role="rowheader"
        className="sticky left-0 z-[1] shrink-0 border-r bg-background pr-3 text-right text-xs leading-8 text-muted-foreground tabular-nums group-hover:bg-muted"
        style={{ width: GUTTER_WIDTH }}
      >
        {index + 1}
      </div>
      {columns.map((column, col) => {
        const value = row[col];
        const selected = selectedCol === col;
        return (
          <div
            key={col}
            id={cellId(index, col)}
            role="gridcell"
            aria-colindex={col + 2}
            aria-selected={selected}
            onClick={() => onSelect(index, col)}
            className={cn(
              "shrink-0 cursor-default truncate border-r px-3 font-mono text-xs leading-8",
              isNumericType(column.type) && "text-right",
              selected && "bg-accent ring-2 ring-primary ring-inset",
            )}
            style={{ width: widths[col] }}
          >
            {value === null ? <span className="text-muted-foreground">NULL</span> : value}
          </div>
        );
      })}
    </div>
  );
}
