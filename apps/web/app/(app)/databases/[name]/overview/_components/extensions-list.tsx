"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import type { Extension } from "../_lib/types";
import { ExtensionRow } from "./extension-row";

export function ExtensionsList({ database, extensions }: { database: string; extensions: Extension[] }) {
  const [filter, setFilter] = useState("");
  const shown = extensions.filter(({ name }) => name.toLowerCase().includes(filter.trim().toLowerCase()));
  return (
    <div className="grid gap-3">
      <Input type="search" aria-label="Filter extensions" placeholder="Filter by name" value={filter} onChange={(event) => setFilter(event.target.value)} />
      {shown.length === 0 ? (
        <p className="text-sm text-muted-foreground">No extensions match.</p>
      ) : (
        <ul className="divide-y rounded-lg border bg-card">
          {shown.map((extension) => (
            <ExtensionRow key={extension.name} database={database} extension={extension} />
          ))}
        </ul>
      )}
    </div>
  );
}
