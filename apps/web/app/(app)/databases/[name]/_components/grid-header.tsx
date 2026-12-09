import { ArrowDownIcon, ArrowUpIcon } from "lucide-react";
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
    <div role="row" aria-rowindex={1} className="sticky top-0 z-10 flex border-b bg-muted" style={{ height: HEADER_HEIGHT }}>
      <div
        role="columnheader"
        aria-label="Row number"
        className="sticky left-0 z-20 shrink-0 border-r bg-muted"
        style={{ width: GUTTER_WIDTH }}
      />
      {headers.map((header, index) => {
        const column = columns[index];
        const numeric = isNumericType(column.type);
        const active = sort?.column === column.name;
        const label = (
          <>
            <span className="flex w-full min-w-0 items-center gap-1">
              <span className={cn("truncate text-xs font-medium", numeric && "ml-auto")}>{column.name}</span>
              {active && (sort.dir === "asc" ? <ArrowUpIcon className="size-3 shrink-0" aria-hidden /> : <ArrowDownIcon className="size-3 shrink-0" aria-hidden />)}
            </span>
            <span className={cn("w-full truncate text-[11px] font-normal text-muted-foreground", numeric ? "text-right" : "text-left")}>
              {column.type}
            </span>
          </>
        );
        return (
          <div
            key={header.id}
            role="columnheader"
            aria-colindex={index + 2}
            aria-sort={onSort ? ariaSort(sort, column.name) : undefined}
            className="relative shrink-0 border-r"
            style={{ width: header.getSize() }}
          >
            {onSort ? (
              <button
                type="button"
                onClick={() => onSort(column.name)}
                className="flex h-full w-full flex-col justify-center px-3 text-left outline-none hover:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
              >
                {label}
              </button>
            ) : (
              <div className="flex h-full w-full flex-col justify-center px-3">{label}</div>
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
