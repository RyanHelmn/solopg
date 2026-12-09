"use client";

import { DownloadIcon, RefreshCwIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { TableView } from "../_lib/explorer-url";
import type { Filter } from "../_lib/filters";
import type { SchemaTable } from "../_lib/types";
import { AddFilter } from "./add-filter";
import { FilterChips } from "./filter-chips";
import { ViewSwitch } from "./view-switch";

type Props = {
  table: SchemaTable;
  view: TableView;
  onViewChange: (view: TableView) => void;
  filters: Filter[];
  onFiltersChange: (filters: Filter[]) => void;
  refreshing: boolean;
  onRefresh: () => void;
  canExport: boolean;
  onExport: () => void;
};

export function ExplorerToolbar({
  table,
  view,
  onViewChange,
  filters,
  onFiltersChange,
  refreshing,
  onRefresh,
  canExport,
  onExport,
}: Props) {
  return (
    <div className="grid gap-2 border-b px-4 py-2.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h1 className="min-w-0 truncate font-mono text-sm font-medium">
          <span className="text-muted-foreground">{table.schema}.</span>
          {table.name}
        </h1>
        {table.kind !== "table" && <Badge>{table.kind}</Badge>}
        <ViewSwitch view={view} onChange={onViewChange} />
        <div className="ml-auto flex items-center gap-2">
          {view === "data" && <AddFilter columns={table.columns} onAdd={(filter) => onFiltersChange([...filters, filter])} />}
          <Button type="button" variant="outline" size="sm" onClick={onRefresh} aria-label="Refresh" title="Refresh">
            <RefreshCwIcon className={refreshing ? "animate-spin" : undefined} aria-hidden />
          </Button>
          {view === "data" && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!canExport}
              title="Exports the rows loaded so far"
              onClick={onExport}
            >
              <DownloadIcon aria-hidden />
              Export CSV
            </Button>
          )}
        </div>
      </div>
      {view === "data" && filters.length > 0 && (
        <FilterChips filters={filters} onRemove={(index) => onFiltersChange(filters.filter((_, i) => i !== index))} />
      )}
    </div>
  );
}
