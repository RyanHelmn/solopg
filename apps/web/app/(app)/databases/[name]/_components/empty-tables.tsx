"use client";

import { PlusIcon, Table2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useExplorerParams } from "../_hooks/use-explorer-params";
import { STARTER_SQL } from "../_lib/create-table";
import { DEFAULT_LIMIT } from "../_lib/explorer-url";
import { loadDraft, saveDraft } from "../sql/_lib/draft";
import { NewTablePane } from "./new-table-pane";

export function EmptyTables({ name }: { name: string }) {
  const router = useRouter();
  const { navigate } = useExplorerParams();
  const [creating, setCreating] = useState(false);
  if (creating) {
    return (
      <NewTablePane
        name={name}
        schema="public"
        tables={[]}
        onCancel={() => setCreating(false)}
        onCreated={(table) => navigate({ table, sort: null, filters: [], limit: DEFAULT_LIMIT, offset: 0 })}
      />
    );
  }
  return (
    <div className="grid h-full place-items-center p-6">
      <div className="grid max-w-sm justify-items-center gap-2 text-center">
        <Table2Icon className="size-8 text-muted-foreground" aria-hidden />
        <p className="font-medium">No tables yet</p>
        <p className="text-sm text-muted-foreground">Tables show up here once your app’s migrations have run. To try things out, make one here or write the SQL yourself.</p>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setCreating(true)}>
            <PlusIcon aria-hidden />
            New table
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              if (loadDraft(name) === "") saveDraft(name, STARTER_SQL);
              router.push(`/databases/${encodeURIComponent(name)}/sql`);
            }}
          >
            Write it in the SQL Editor
          </Button>
        </div>
      </div>
    </div>
  );
}
