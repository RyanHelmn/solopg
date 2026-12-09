"use client";

import { Columns3Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { SchemaColumn } from "../_lib/types";

type Props = { columns: SchemaColumn[]; hidden: string[]; onToggle: (column: string) => void };

export function ColumnsMenu({ columns, hidden, onToggle }: Props) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="ghost" size="toolbar">
          <Columns3Icon aria-hidden />
          Columns
          {hidden.length > 0 && <span className="text-foreground tabular-nums">{columns.length - hidden.length}/{columns.length}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="max-h-80 w-56 overflow-y-auto p-1">
        {columns.map((column, index) => {
          const shown = !hidden.includes(column.name);
          return (
            <div key={column.name} className="flex items-center gap-2 rounded-sm px-2 py-1.5 hover:bg-muted">
              <Checkbox
                id={`column-${index}`}
                checked={shown}
                disabled={shown && hidden.length === columns.length - 1}
                onCheckedChange={() => onToggle(column.name)}
              />
              <Label htmlFor={`column-${index}`} className="min-w-0 flex-1 truncate text-[13px] font-normal">
                {column.name}
              </Label>
            </div>
          );
        })}
      </PopoverContent>
    </Popover>
  );
}
