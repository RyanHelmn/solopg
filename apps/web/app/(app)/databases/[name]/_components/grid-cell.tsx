"use client";

import { ArrowUpRightIcon } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { displayValue, isNumericType, type Option } from "../_lib/column-types";
import { isExpandable, type Cursor } from "../_lib/grid";
import type { RowMeta } from "../_lib/grid-data";
import type { Cell, Column } from "../_lib/types";
import { CellEditor } from "./cell-editor";
import { SelectEditor } from "./select-editor";
import { ValuePopover } from "./value-popover";

type Props = {
  id: string;
  colIndex: number;
  column: Column;
  value: Cell;
  width: number;
  cursor: Cursor | null;
  kind: RowMeta["kind"];
  dirty: boolean;
  nullable: boolean;
  editable: boolean;
  options: Option[] | null;
  onFollow: ((value: string) => void) | undefined;
  onSelect: () => void;
  onEdit: () => void;
  onFinish: (value: Cell | undefined, refocus: boolean, step?: 1 | -1) => void;
  onViewChange: (open: boolean) => void;
};

function content(type: string, value: Cell, kind: RowMeta["kind"], dirty: boolean) {
  if (kind === "new" && !dirty) return <span className="text-muted-foreground">DEFAULT</span>;
  return value === null ? <span className="text-muted-foreground">NULL</span> : displayValue(type, value);
}

export function GridCell({ id, colIndex, column, value, width, cursor, kind, dirty, nullable, editable, options, onFollow, onSelect, onEdit, onFinish, onViewChange }: Props) {
  const [truncated, setTruncated] = useState(false);
  const numeric = isNumericType(column.type);
  const editing = cursor?.mode === "editing";
  const viewing = cursor?.mode === "viewing";
  const expandable = cursor !== null && !editing && isExpandable(column, value, truncated);
  return (
    <div
      id={id}
      role="gridcell"
      aria-colindex={colIndex}
      aria-selected={cursor !== null}
      onClick={(event) => !editing && event.currentTarget.contains(event.target as Node) && onSelect()}
      onDoubleClick={(event) => event.currentTarget.contains(event.target as Node) && editable && onEdit()}
      className={cn(
        "relative shrink-0 cursor-pointer border-r border-border/60 text-sm leading-8",
        numeric && "text-right tabular-nums",
        dirty && "bg-primary/10",
        kind === "deleted" && "bg-destructive/10 text-muted-foreground line-through",
        cursor && "bg-accent/40 ring-1 ring-primary ring-inset",
      )}
      style={{ width }}
    >
      {editing && options ? (
        <SelectEditor
          value={value}
          options={options}
          nullable={nullable}
          openOnMount={!cursor.tabbed}
          ariaLabel={`Edit ${column.name}`}
          onDone={onFinish}
        />
      ) : editing ? (
        <CellEditor
          initial={cursor.initial}
          original={value}
          type={column.type}
          nullable={nullable}
          numeric={numeric}
          ariaLabel={`Edit ${column.name}`}
          onDone={onFinish}
        />
      ) : (
        <span
          data-value
          ref={(element) => {
            if (element && cursor) setTruncated(element.scrollWidth > element.clientWidth);
          }}
          className="block truncate px-3"
        >
          {content(column.type, value, kind, dirty)}
        </span>
      )}
      {cursor && !editing && onFollow && value !== null && (
        <button
          type="button"
          aria-label={`Open the row ${column.name} points to`}
          title="Open the row this points to"
          onClick={(event) => {
            event.stopPropagation();
            onFollow(value);
          }}
          className={cn(
            "absolute top-1/2 -translate-y-1/2 rounded bg-muted p-1 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
            numeric ? "left-1" : expandable ? "right-7" : "right-1",
          )}
        >
          <ArrowUpRightIcon className="size-3" aria-hidden />
        </button>
      )}
      {cursor && !editing && (expandable || viewing) && (
        <ValuePopover
          column={column}
          value={value}
          editable={editable}
          nullable={nullable}
          expandable={expandable}
          open={viewing}
          onOpenChange={onViewChange}
          onApply={(next) => onFinish(next, true)}
        />
      )}
    </div>
  );
}
