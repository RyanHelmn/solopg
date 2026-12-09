import { EyeIcon, LayersIcon, Link2Icon, Table2Icon, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatCompact } from "../_lib/format";
import type { SchemaTable, TableKind } from "../_lib/types";

const ICONS: Record<TableKind, LucideIcon> = {
  table: Table2Icon,
  "partitioned table": Table2Icon,
  view: EyeIcon,
  "materialized view": LayersIcon,
  "foreign table": Link2Icon,
};

type Props = { table: SchemaTable; selected: boolean; onSelect: () => void };

export function TableListItem({ table, selected, onSelect }: Props) {
  const Icon = ICONS[table.kind];
  return (
    <button
      type="button"
      aria-current={selected ? "true" : undefined}
      title={table.kind === "table" ? undefined : table.kind}
      onClick={onSelect}
      className={cn(
        "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring",
        selected && "bg-accent font-medium text-accent-foreground hover:bg-accent",
      )}
    >
      <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <span className="min-w-0 flex-1 truncate font-mono text-xs">{table.name}</span>
      {table.estimatedRows !== null && (
        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{formatCompact(table.estimatedRows)}</span>
      )}
    </button>
  );
}
