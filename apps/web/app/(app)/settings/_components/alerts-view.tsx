"use client";

import { QueryError } from "@/components/query-error";
import { useAlerts } from "../_hooks/use-alerts";
import { AlertChecks } from "./alert-checks";
import { AlertsForm } from "./alerts-form";

export function AlertsView() {
  const { data, error, isPending, refetch } = useAlerts();
  if (error) return <QueryError title="Could not load the alerts" error={error} onRetry={() => refetch()} />;
  if (isPending) return <p className="text-sm text-muted-foreground">Loading alerts…</p>;
  return (
    <div className="grid gap-8">
      <AlertChecks checks={data.checks} />
      <AlertsForm alerts={data} />
    </div>
  );
}
