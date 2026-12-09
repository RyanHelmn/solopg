import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { CHECK_WIDTH, ROW_HEIGHT, type Cursor, type GridEdit } from "../_lib/grid";
import type { Cell, Column } from "../_lib/types";
import { GridCell } from "./grid-cell";

type Props = {
  widths: number[];
  columns: Column[];
  row: Cell[];
  index: number;
  start: number;
  width: number;
  cursor: Cursor | null;
  edit: GridEdit | null;
  cellId: (row: number, col: number) => string;
  canEdit: (row: number, col: number) => boolean;
  links: boolean[] | undefined;
  onFollow: ((col: number, value: string) => void) | undefined;
  onSelect: (row: number, col: number) => void;
  onEdit: (row: number, col: number) => void;
  onFinish: (value: Cell | undefined, refocus: boolean, step?: 1 | -1) => void;
  onViewChange: (open: boolean) => void;
};

export function GridRow({ widths, columns, row, index, start, width, cursor, edit, cellId, canEdit, links, onFollow, onSelect, onEdit, onFinish, onViewChange }: Props) {
  const meta = edit?.meta[index];
  const offset = edit ? 2 : 1;
  return (
    <div
      role="row"
      aria-rowindex={index + 2}
      className={cn("group absolute top-0 left-0 flex border-b border-border/60 hover:bg-muted/50", meta?.kind === "new" && "bg-primary/5")}
      style={{ height: ROW_HEIGHT, width, transform: `translateY(${start}px)` }}
    >
      {edit && meta && (
        <div
          role="gridcell"
          aria-colindex={1}
          className="sticky left-0 z-[1] flex shrink-0 items-center justify-center bg-background group-hover:bg-muted"
          style={{ width: CHECK_WIDTH }}
        >
          <Checkbox
            aria-label={`Select row ${index + 1}`}
            disabled={edit.locked || meta.kind === "deleted"}
            checked={edit.ticked.includes(meta.id)}
            onCheckedChange={(checked) => edit.onTick(meta.id, checked === true)}
          />
        </div>
      )}
      {columns.map((column, col) => (
        <GridCell
          key={col}
          id={cellId(index, col)}
          colIndex={col + offset}
          column={column}
          value={row[col]}
          width={widths[col]}
          cursor={cursor?.col === col ? cursor : null}
          kind={meta?.kind ?? "existing"}
          dirty={meta?.dirty[col] ?? false}
          nullable={edit?.nullable[col] ?? false}
          editable={canEdit(index, col)}
          options={edit?.options[col] ?? null}
          onFollow={links?.[col] && onFollow ? (value) => onFollow(col, value) : undefined}
          onSelect={() => onSelect(index, col)}
          onEdit={() => onEdit(index, col)}
          onFinish={onFinish}
          onViewChange={onViewChange}
        />
      ))}
    </div>
  );
}
