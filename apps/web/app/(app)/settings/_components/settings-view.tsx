"use client";

import { QueryError } from "@/components/query-error";
import { useConfig } from "../_hooks/use-config";
import { SettingsForm } from "./settings-form";
import { UpdateCheck } from "./update-check";

export function SettingsView() {
  const { data, error, isPending, refetch } = useConfig();
  if (error) return <QueryError title="Could not load the settings" error={error} onRetry={() => refetch()} />;
  if (isPending) return <p className="text-sm text-muted-foreground">Loading settings…</p>;
  return (
    <div className="grid gap-8">
      <SettingsForm config={data} />
      <UpdateCheck />
    </div>
  );
}
