"use client";

import { QueryError } from "@/components/query-error";
import { useConfig } from "../../settings/_hooks/use-config";
import { useDatabases } from "../_hooks/use-databases";
import { DatabaseList } from "./database-list";
import { ImportsList } from "./imports-list";

export function DatabasesView() {
  const databases = useDatabases();
  const config = useConfig();
  if (databases.error) {
    return <QueryError title="Could not load the databases" error={databases.error} onRetry={() => databases.refetch()} />;
  }
  if (databases.isPending) return <p className="text-sm text-muted-foreground">Loading databases…</p>;
  return (
    <>
      <ImportsList />
      <DatabaseList databases={databases.data} canExpose={!!config.data?.PUBLIC_HOST} />
    </>
  );
}
