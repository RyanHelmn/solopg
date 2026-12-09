"use client";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { TableView } from "../_lib/explorer-url";

export function ViewSwitch({ view, onChange }: { view: TableView; onChange: (view: TableView) => void }) {
  return (
    <Tabs value={view} onValueChange={(value) => onChange(value === "columns" ? "columns" : "data")} className="gap-0">
      <TabsList aria-label="Table view">
        <TabsTrigger value="data">Data</TabsTrigger>
        <TabsTrigger value="columns">Columns</TabsTrigger>
      </TabsList>
    </Tabs>
  );
}
