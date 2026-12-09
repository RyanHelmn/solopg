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
        "flex w-full items-center gap-2 rounded-md px-2 py-1 text-left text-[13px] text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
        selected && "bg-muted font-medium text-foreground",
      )}
    >
      <Icon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
      <span className="min-w-0 flex-1 truncate">{table.name}</span>
      {table.estimatedRows !== null && (
        <span className="shrink-0 text-[11px] font-normal text-muted-foreground tabular-nums">{formatCompact(table.estimatedRows)}</span>
      )}
    </button>
  );
}
