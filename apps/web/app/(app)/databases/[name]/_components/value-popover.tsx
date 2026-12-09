"use client";

import { Maximize2Icon } from "lucide-react";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import type { Cell, Column } from "../_lib/types";
import { ValueEditor } from "./value-editor";
import { ValueViewer } from "./value-viewer";

type Props = {
  column: Column;
  value: Cell;
  editable: boolean;
  nullable: boolean;
  expandable: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onApply: (value: Cell) => void;
};

export function ValuePopover({ column, value, editable, nullable, expandable, open, onOpenChange, onApply }: Props) {
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverAnchor asChild>
        <span aria-hidden className="pointer-events-none absolute inset-0" />
      </PopoverAnchor>
      {expandable && (
        <button
          type="button"
          aria-label={`Expand value of ${column.name}`}
          title="Expand value"
          onClick={(event) => {
            event.stopPropagation();
            onOpenChange(true);
          }}
          className="absolute top-1/2 right-1 -translate-y-1/2 rounded bg-muted p-1 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Maximize2Icon className="size-3" aria-hidden />
        </button>
      )}
      <PopoverContent className="w-[28rem] max-w-[90vw] p-3" onCloseAutoFocus={(event) => event.preventDefault()}>
        {editable ? (
          <ValueEditor column={column} value={value} nullable={nullable} onApply={onApply} onCancel={() => onOpenChange(false)} />
        ) : (
          <ValueViewer column={column} value={value} />
        )}
      </PopoverContent>
    </Popover>
  );
}
