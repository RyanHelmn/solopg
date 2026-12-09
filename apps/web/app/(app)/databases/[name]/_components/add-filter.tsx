"use client";

import { ListFilterIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { Filter } from "../_lib/filters";
import type { SchemaColumn } from "../_lib/types";
import { AddFilterForm } from "./add-filter-form";

type Props = { columns: SchemaColumn[]; count: number; onAdd: (filter: Filter) => void };

export function AddFilter({ columns, count, onAdd }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="ghost" size="toolbar">
          <ListFilterIcon aria-hidden />
          Filters
          {count > 0 && <span className="text-foreground tabular-nums">{count}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent>
        <AddFilterForm
          columns={columns}
          onAdd={(filter) => {
            onAdd(filter);
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
