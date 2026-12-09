"use client";

import type { ReactNode } from "react";
import { QueryError } from "@/components/query-error";
import type { Filter } from "../_lib/filters";
import { FilterChips } from "./filter-chips";

type Props = {
  title: string;
  left: ReactNode;
  right: ReactNode;
  notice: string | null;
  saveError: Error | null;
  onRetrySave: () => void;
  filters: Filter[];
  onRemoveFilter: (index: number) => void;
};

export function ExplorerToolbar({ title, left, right, notice, saveError, onRetrySave, filters, onRemoveFilter }: Props) {
  return (
    <div className="grid gap-1.5 border-b px-3 py-1">
      <h1 className="sr-only">{title}</h1>
      <div className="flex flex-wrap items-center gap-x-1 gap-y-1 text-xs text-muted-foreground">
        {left}
        {notice && <span className="px-2">{notice}</span>}
        <div className="ml-auto flex items-center gap-1">{right}</div>
      </div>
      {saveError && <QueryError title="Could not save the changes" error={saveError} onRetry={onRetrySave} />}
      {filters.length > 0 && <FilterChips filters={filters} onRemove={onRemoveFilter} />}
    </div>
  );
}
