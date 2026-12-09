import { ArrowDownIcon, ArrowUpDownIcon, ArrowUpIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { isNumericType } from "../_lib/column-types";
import { GUTTER_WIDTH, HEADER_HEIGHT, type GridTable } from "../_lib/grid";
import type { Column, Sort } from "../_lib/types";

type Props = { table: GridTable; columns: Column[]; sort: Sort | null; onSort?: (column: string) => void };

function ariaSort(sort: Sort | null, name: string) {
  if (sort?.column !== name) return "none";
  return sort.dir === "asc" ? "ascending" : "descending";
}

export function GridHeader({ table, columns, sort, onSort }: Props) {
  const headers = table.getHeaderGroups()[0]?.headers ?? [];
  return (
    <div role="row" aria-rowindex={1} className="sticky top-0 z-10 flex border-b bg-background" style={{ height: HEADER_HEIGHT }}>
      <div
        role="columnheader"
        aria-label="Row number"
        className="sticky left-0 z-20 shrink-0 border-r border-border/60 bg-background"
        style={{ width: GUTTER_WIDTH }}
      />
      {headers.map((header, index) => {
        const column = columns[index];
        const numeric = isNumericType(column.type);
        const active = sort?.column === column.name;
        const SortIcon = !active ? ArrowUpDownIcon : sort.dir === "asc" ? ArrowUpIcon : ArrowDownIcon;
        const label = (
          <span className={cn("flex w-full min-w-0 items-center gap-1.5", numeric && "justify-end")}>
            <span className="truncate text-xs font-medium">{column.name}</span>
            <span className="min-w-0 shrink-[4] truncate text-[11px] font-normal text-muted-foreground">{column.type}</span>
            {onSort && <SortIcon className={cn("size-3.5 shrink-0", active ? "text-primary" : "text-muted-foreground/50 group-hover:text-foreground")} aria-hidden />}
          </span>
        );
        return (
          <div
            key={header.id}
            role="columnheader"
            aria-colindex={index + 2}
            aria-sort={onSort ? ariaSort(sort, column.name) : undefined}
            className="relative shrink-0 border-r border-border/60"
            style={{ width: header.getSize() }}
          >
            {onSort ? (
              <button
                type="button"
                onClick={() => onSort(column.name)}
                title={`Sort by ${column.name}`}
                className="group flex h-full w-full items-center px-3 text-left outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
              >
                {label}
              </button>
            ) : (
              <div className="flex h-full w-full items-center px-3">{label}</div>
            )}
            <div
              aria-hidden
              onMouseDown={header.getResizeHandler()}
              onTouchStart={header.getResizeHandler()}
              onDoubleClick={() => header.column.resetSize()}
              className={cn(
                "absolute inset-y-0 -right-1 z-10 w-2 cursor-col-resize touch-none select-none hover:bg-primary/40",
                header.column.getIsResizing() && "bg-primary/60",
              )}
            />
          </div>
        );
      })}
    </div>
  );
}
