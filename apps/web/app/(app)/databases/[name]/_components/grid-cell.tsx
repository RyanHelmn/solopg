"use client";

import { cn } from "@/lib/utils";
import { isNumericType } from "../_lib/column-types";
import { isExpandable, type Cursor } from "../_lib/grid";
import type { RowMeta } from "../_lib/grid-data";
import type { Cell, Column } from "../_lib/types";
import { CellEditor } from "./cell-editor";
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
  onSelect: () => void;
  onEdit: () => void;
  onFinish: (value: Cell | undefined, refocus: boolean) => void;
  onViewChange: (open: boolean) => void;
};

function content(value: Cell, kind: RowMeta["kind"], dirty: boolean) {
  if (kind === "new" && !dirty) return <span className="text-muted-foreground">DEFAULT</span>;
  return value === null ? <span className="text-muted-foreground">NULL</span> : value;
}

export function GridCell({ id, colIndex, column, value, width, cursor, kind, dirty, nullable, editable, onSelect, onEdit, onFinish, onViewChange }: Props) {
  const numeric = isNumericType(column.type);
  const editing = cursor?.mode === "editing";
  const expandable = cursor !== null && !editing && isExpandable(column, value, width);
  return (
    <div
      id={id}
      role="gridcell"
      aria-colindex={colIndex}
      aria-selected={cursor !== null}
      onClick={(event) => !editing && event.currentTarget.contains(event.target as Node) && onSelect()}
      onDoubleClick={(event) => event.currentTarget.contains(event.target as Node) && editable && onEdit()}
      className={cn(
        "relative shrink-0 cursor-pointer border-r border-border/60 text-[13px] leading-8",
        numeric && "text-right tabular-nums",
        dirty && "bg-primary/10",
        kind === "deleted" && "text-muted-foreground line-through",
        cursor && "bg-accent/40 ring-1 ring-primary ring-inset",
      )}
      style={{ width }}
    >
      {editing ? (
        <CellEditor
          initial={cursor.initial}
          original={value ?? ""}
          nullable={nullable}
          numeric={numeric}
          ariaLabel={`Edit ${column.name}`}
          onDone={onFinish}
        />
      ) : (
        <span className="block truncate px-3">{content(value, kind, dirty)}</span>
      )}
      {expandable && (
        <ValuePopover
          column={column}
          value={value}
          editable={editable}
          open={cursor.mode === "viewing"}
          onOpenChange={onViewChange}
          onApply={(next) => onFinish(next, true)}
        />
      )}
    </div>
  );
}
