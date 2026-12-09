"use client";

import { DownloadIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DataGrid } from "../../_components/data-grid";
import { downloadCsv, toCsv } from "../../_lib/csv";
import { confirmation, formatDuration, rowsShown } from "../_lib/results";
import type { StatementResult } from "../_lib/types";

export function ResultView({ result, durationMs }: { result: StatementResult; durationMs: number }) {
  const hasColumns = result.columns.length > 0;
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1">
        {hasColumns ? (
          <DataGrid columns={result.columns} rows={result.rows} emptyMessage="No rows returned." ariaLabel="Query result" />
        ) : (
          <p className="p-4 text-sm">{confirmation(result)}</p>
        )}
      </div>
      <div className="flex items-center gap-3 border-t px-4 py-1.5 text-xs text-muted-foreground">
        {hasColumns && <span>{rowsShown(result)}</span>}
        <span>{formatDuration(durationMs)}</span>
        {hasColumns && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="ml-auto h-6 px-2 text-xs"
            disabled={result.rows.length === 0}
            onClick={() => downloadCsv("query-result.csv", toCsv(result.columns, result.rows))}
          >
            <DownloadIcon aria-hidden />
            Export CSV
          </Button>
        )}
      </div>
    </div>
  );
}
