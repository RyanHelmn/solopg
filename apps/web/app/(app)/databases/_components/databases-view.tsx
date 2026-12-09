"use client";

import { QueryError } from "@/components/query-error";
import { useConfig } from "../../settings/_hooks/use-config";
import { useDatabases } from "../_hooks/use-databases";
import { DatabaseList } from "./database-list";
import { DatabasesSkeleton } from "./databases-skeleton";
import { ImportsList } from "./imports-list";

export function DatabasesView() {
  const databases = useDatabases();
  const config = useConfig();
  if (databases.error) {
    return <QueryError title="Could not load the databases" error={databases.error} onRetry={() => databases.refetch()} />;
  }
  if (databases.isPending) return <DatabasesSkeleton />;
  return (
    <>
      <ImportsList />
      <DatabaseList databases={databases.data} canExpose={!!config.data?.PUBLIC_HOST} />
    </>
  );
}
