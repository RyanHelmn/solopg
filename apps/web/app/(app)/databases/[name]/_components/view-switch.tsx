"use client";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { TableView } from "../_lib/explorer-url";

export function ViewSwitch({ view, onChange }: { view: TableView; onChange: (view: TableView) => void }) {
  return (
    <Tabs value={view} onValueChange={(value) => onChange(value === "columns" ? "columns" : "data")} className="gap-0">
      <TabsList aria-label="Table view" className="rounded-md p-0.5">
        <TabsTrigger value="data" className="rounded-sm px-2.5 py-0.5 text-xs">Data</TabsTrigger>
        <TabsTrigger value="columns" className="rounded-sm px-2.5 py-0.5 text-xs">Columns</TabsTrigger>
      </TabsList>
    </Tabs>
  );
}
