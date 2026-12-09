"use client";

import { Maximize2Icon } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { isJsonType } from "../_lib/column-types";
import { formatJsonText } from "../_lib/json-format";
import type { Cell, Column } from "../_lib/types";
import { CopyValueButton } from "./copy-value-button";
import { ValueEditor } from "./value-editor";

type Props = {
  column: Column;
  value: Cell;
  editable: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onApply: (value: string) => void;
};

export function ValuePopover({ column, value, editable, open, onOpenChange, onApply }: Props) {
  const json = isJsonType(column.type);
  const text = value === null ? "" : json ? formatJsonText(value) : value;
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`Expand value of ${column.name}`}
          title="Expand value"
          onClick={(event) => event.stopPropagation()}
          className="absolute top-1/2 right-1 -translate-y-1/2 rounded bg-muted p-1 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Maximize2Icon className="size-3" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-96 max-w-[90vw] p-3" onCloseAutoFocus={(event) => event.preventDefault()}>
        {editable ? (
          <ValueEditor
            initial={text}
            copyable={value}
            code={json}
            ariaLabel={`Value of ${column.name}`}
            onApply={onApply}
            onCancel={() => onOpenChange(false)}
          />
        ) : (
          <div className="grid gap-2">
            <pre
              tabIndex={0}
              aria-label={`Value of ${column.name}`}
              className={cn(
                "max-h-72 overflow-auto break-all whitespace-pre-wrap outline-none focus-visible:ring-2 focus-visible:ring-ring",
                json ? "font-mono text-xs" : "font-sans text-[13px]",
              )}
            >
              {text}
            </pre>
            <div className="flex">{value !== null && <CopyValueButton value={value} />}</div>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
