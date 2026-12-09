import { ArrowDownIcon, ArrowUpDownIcon, ArrowUpIcon, LockIcon } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { isNumericType } from "../_lib/column-types";
import { fittedWidth } from "../_lib/fit-width";
import { CHECK_WIDTH, HEADER_HEIGHT, type GridEdit, type GridTable } from "../_lib/grid";
import type { Column, Sort } from "../_lib/types";

type Props = { table: GridTable; columns: Column[]; sort: Sort | null; onSort?: (column: string) => void; edit: GridEdit | null };

function ariaSort(sort: Sort | null, name: string) {
  if (sort?.column !== name) return "none";
  return sort.dir === "asc" ? "ascending" : "descending";
}

export function GridHeader({ table, columns, sort, onSort, edit }: Props) {
  const headers = table.getHeaderGroups()[0]?.headers ?? [];
  const selectable = edit?.meta.filter((meta) => meta.kind !== "deleted") ?? [];
  const offset = edit ? 2 : 1;
  return (
    <div role="row" aria-rowindex={1} className="sticky top-0 z-10 flex border-b bg-background" style={{ height: HEADER_HEIGHT }}>
      {edit && (
        <div
          role="columnheader"
          aria-colindex={1}
          className="sticky left-0 z-20 flex shrink-0 items-center justify-center bg-background"
          style={{ width: CHECK_WIDTH }}
        >
          <Checkbox
            aria-label="Select all rows"
            disabled={edit.locked || selectable.length === 0}
            checked={selectable.length > 0 && selectable.every((meta) => edit.ticked.includes(meta.id))}
            onCheckedChange={(checked) => edit.onTickAll(checked === true)}
          />
        </div>
      )}
      {headers.map((header, index) => {
        const column = columns[index];
        const numeric = isNumericType(column.type);
        const active = sort?.column === column.name;
        const SortIcon = !active ? ArrowUpDownIcon : sort.dir === "asc" ? ArrowUpIcon : ArrowDownIcon;
        const label = (
          <span data-label className={cn("flex w-full min-w-0 items-center gap-1.5", numeric && "justify-end")}>
            <span className="truncate text-[13px] font-medium">{column.name}</span>
            <span className="min-w-0 shrink-[4] truncate text-xs font-normal text-muted-foreground">{column.type}</span>
            {edit?.readOnly[index] && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span role="img" aria-label="Set by the database, not editable" className="shrink-0">
                    <LockIcon className="size-3 text-muted-foreground" aria-hidden />
                  </span>
                </TooltipTrigger>
                <TooltipContent>The database fills in this column, so it can&apos;t be edited here.</TooltipContent>
              </Tooltip>
            )}
            {onSort && <SortIcon className={cn("size-3.5 shrink-0", active ? "text-primary" : "text-muted-foreground/50 group-hover:text-foreground")} aria-hidden />}
          </span>
        );
        return (
          <div
            key={header.id}
            role="columnheader"
            aria-colindex={index + offset}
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
              onDoubleClick={(event) => {
                const grid = event.currentTarget.closest("[role=grid]");
                if (!grid) return;
                const width = fittedWidth(grid, index + offset);
                table.setColumnSizing((sizing) => ({ ...sizing, [header.column.id]: width }));
              }}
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
