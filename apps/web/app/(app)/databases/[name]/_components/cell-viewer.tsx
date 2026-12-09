"use client";

import { XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { isJsonType } from "../_lib/column-types";
import type { Cell, Column } from "../_lib/types";
import { CopyValueButton } from "./copy-value-button";

function displayValue(column: Column, value: string) {
  if (!isJsonType(column.type)) return value;
  try {
    return JSON.stringify(JSON.parse(value), null, 2);
  } catch {
    return value;
  }
}

export function CellViewer({ column, value, onClose }: { column: Column; value: Cell; onClose: () => void }) {
  return (
    <aside
      aria-label={`Value of ${column.name}`}
      onKeyDown={(event) => event.key === "Escape" && onClose()}
      className="flex w-80 max-w-[45%] shrink-0 flex-col border-l bg-background"
    >
      <div className="flex items-start justify-between gap-2 border-b px-4 py-3">
        <div className="min-w-0">
          <h2 className="truncate text-sm font-medium">{column.name}</h2>
          <p className="truncate text-xs text-muted-foreground">{column.type}</p>
        </div>
        <div className="flex shrink-0 gap-1">
          {value !== null && <CopyValueButton value={value} />}
          <Button type="button" variant="ghost" size="sm" className="px-2" aria-label="Close value viewer" onClick={onClose}>
            <XIcon aria-hidden />
          </Button>
        </div>
      </div>
      <pre
        tabIndex={0}
        className={cn(
          "min-h-0 flex-1 overflow-auto p-4 break-all whitespace-pre-wrap outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
          isJsonType(column.type) ? "font-mono text-xs" : "font-sans text-[13px]",
        )}
      >
        {value === null ? <span className="text-muted-foreground">NULL</span> : displayValue(column, value)}
      </pre>
    </aside>
  );
}
