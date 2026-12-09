"use client";

import { SearchIcon } from "lucide-react";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { tableKey } from "../_lib/explorer-url";
import type { SchemaTable } from "../_lib/types";
import { TableListItem } from "./table-list-item";

type Props = { tables: SchemaTable[]; selectedKey: string; onSelect: (key: string) => void };

export function TableList({ tables, selectedKey, onSelect }: Props) {
  const [search, setSearch] = useState("");
  const term = search.trim().toLowerCase();
  const visible = tables.filter((table) => tableKey(table).toLowerCase().includes(term));
  const schemas = [...new Set(visible.map((table) => table.schema))];
  const grouped = new Set(tables.map((table) => table.schema)).size > 1;
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="relative p-3">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-5.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          type="search"
          aria-label="Search tables"
          placeholder="Search tables"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="h-8 pl-8"
        />
      </div>
      <nav aria-label="Tables" className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {visible.length === 0 ? (
          <p className="px-2 py-4 text-sm text-muted-foreground">No tables match “{search.trim()}”.</p>
        ) : (
          schemas.map((schema) => (
            <section key={schema} aria-label={grouped ? schema : undefined} className="grid gap-0.5">
              {grouped && (
                <h2 className="px-2 pt-3 pb-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">{schema}</h2>
              )}
              {visible
                .filter((table) => table.schema === schema)
                .map((table) => (
                  <TableListItem
                    key={tableKey(table)}
                    table={table}
                    selected={tableKey(table) === selectedKey}
                    onSelect={() => onSelect(tableKey(table))}
                  />
                ))}
            </section>
          ))
        )}
      </nav>
    </div>
  );
}
