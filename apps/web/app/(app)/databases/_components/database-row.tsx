import { TableIcon } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { Database } from "../types";
import { AccessBadge } from "./access-badge";
import { DatabaseActions } from "./database-actions";

type Props = { database: Database; hasBranches: boolean; canExpose: boolean };

export function DatabaseRow({ database, hasBranches, canExpose }: Props) {
  const { name, parent } = database;
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-3">
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-mono text-sm font-medium">{parent === null ? name : name.slice(parent.length + 1)}</span>
        {parent !== null && <span className="font-mono text-xs text-muted-foreground">{name}</span>}
        <AccessBadge exposed={database.exposed} />
        <span className="text-xs text-muted-foreground">{database.size}</span>
      </div>
      <div className="flex gap-2">
        <Button asChild size="sm">
          <Link href={`/databases/${name}/tables`} aria-label={`Open ${name}`}>
            <TableIcon aria-hidden />
            Open
          </Link>
        </Button>
        <DatabaseActions database={database} hasBranches={hasBranches} canExpose={canExpose} />
      </div>
    </div>
  );
}
