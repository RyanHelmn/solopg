import { DatabaseIcon, GitBranchIcon } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import type { Database } from "../types";
import { AccessBadge } from "./access-badge";
import { DatabaseActions } from "./database-actions";

type Props = { database: Database; hasBranches: boolean; canExpose: boolean };

export function DatabaseRow({ database, hasBranches, canExpose }: Props) {
  const { name, parent, created } = database;
  const Icon = parent === null ? DatabaseIcon : GitBranchIcon;
  return (
    <div className={cn("relative flex items-center gap-4 py-2.5 pr-3 hover:bg-muted/50", parent === null ? "pl-5" : "pl-11")}>
      <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <Link
        href={`/databases/${encodeURIComponent(name)}/tables`}
        aria-label={`Open ${name}`}
        title={name}
        className="min-w-0 flex-1 truncate text-sm font-medium outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring"
      >
        {parent === null ? name : name.slice(parent.length + 1)}
      </Link>
      <AccessBadge exposed={database.exposed} className="hidden w-24 sm:flex" />
      <span className="hidden w-24 text-xs text-muted-foreground md:block" title={created ?? undefined}>
        {created ? new Date(created).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : ""}
      </span>
      <span className="w-16 text-right text-xs text-muted-foreground tabular-nums">{database.size}</span>
      <div className="relative flex w-28 justify-end">
        <DatabaseActions database={database} hasBranches={hasBranches} canExpose={canExpose} />
      </div>
    </div>
  );
}
