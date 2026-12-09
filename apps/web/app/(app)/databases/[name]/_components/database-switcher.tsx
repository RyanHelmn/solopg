"use client";

import { ChevronsUpDownIcon } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import type { Database } from "../../types";
import type { ExplorerTab } from "./explorer-tabs";

type Props = { current: Database; databases: Database[]; tab: ExplorerTab };

function label({ name, parent }: Database) {
  return parent === null ? name : `${parent} / ${name.slice(parent.length + 1)}`;
}

export function DatabaseSwitcher({ current, databases, tab }: Props) {
  const names = new Set(databases.map((database) => database.name));
  const roots = databases.filter((database) => database.parent === null || !names.has(database.parent));
  const entries = roots.flatMap((root) => [
    { database: root, branch: false },
    ...databases.filter((database) => database.parent === root.name).map((database) => ({ database, branch: true })),
  ]);
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="sm" className="px-2" aria-label={`Database: ${label(current)}. Switch database`}>
          <span className="font-medium">{label(current)}</span>
          <ChevronsUpDownIcon className="size-3.5 text-muted-foreground" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-80 min-w-56 overflow-y-auto">
        {entries.map(({ database, branch }) => (
          <DropdownMenuItem key={database.name} asChild>
            <Link
              href={`/databases/${encodeURIComponent(database.name)}/${tab}`}
              aria-current={database.name === current.name ? "true" : undefined}
              className={cn("text-[13px]", branch && "pl-6", database.name === current.name && "bg-accent text-accent-foreground")}
            >
              {branch ? database.name.slice((database.parent ?? "").length + 1) : database.name}
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
