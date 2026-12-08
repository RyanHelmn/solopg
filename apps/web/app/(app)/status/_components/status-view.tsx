"use client";

import { CheckIcon, TriangleAlertIcon } from "lucide-react";
import { QueryError } from "@/components/query-error";
import { Badge } from "@/components/ui/badge";
import { useConfig } from "../../settings/_hooks/use-config";
import { useStatus } from "../_hooks/use-status";

const CHECKS = [
  {
    key: "pigsty",
    good: "yes",
    label: "Pigsty",
    ok: "Found on this server.",
    bad: "Not found. Solopg needs Pigsty to manage PostgreSQL.",
  },
  {
    key: "role",
    good: "primary",
    label: "Server role",
    ok: "This server is the primary, so databases can be created and changed.",
    bad: "This server is a replica. Databases can only be created and changed on the primary.",
  },
  {
    key: "pooler_auth_query",
    good: "yes",
    label: "Pooler password lookup",
    ok: "The pooler checks passwords with PostgreSQL, so a new database works through its pooled connection string.",
    bad: "The pooler does not check passwords with PostgreSQL, so pooled connection strings for new databases may be refused.",
  },
  {
    key: "pooler_wildcard",
    good: "yes",
    label: "Pooler database list",
    ok: "The pooler accepts every database, so a new one does not have to be added to it by hand.",
    bad: "The pooler only accepts the databases listed in its own file, so pooled connection strings for new databases may be refused.",
  },
];

const DETAILS = [
  { key: "pigsty_version", label: "Pigsty version" },
  { key: "pigsty_home", label: "Pigsty directory", setting: "PIGSTY_HOME" },
  { key: "cluster", label: "Cluster", setting: "CLUSTER" },
  { key: "postgres", label: "PostgreSQL version" },
  { key: "postgres_port", label: "PostgreSQL port", setting: "PG_PORT" },
  { key: "pooler_port", label: "Pooler port", setting: "POOLER_PORT" },
  { key: "data_fs", label: "Data filesystem" },
];

const ROW = "grid gap-1 px-5 py-3 sm:grid-cols-[14rem_1fr] sm:gap-4";

export function StatusView() {
  const { data, error, isPending, refetch } = useStatus();
  const config = useConfig().data;
  if (error) return <QueryError title="Could not load the status" error={error} onRetry={() => refetch()} />;
  if (isPending) return <p className="text-sm text-muted-foreground">Loading status…</p>;
  return (
    <div className="grid gap-8">
      <section aria-labelledby="status-checks">
        <h2 id="status-checks" className="mb-3 text-sm font-medium text-muted-foreground">
          Checks
        </h2>
        <ul className="grid divide-y rounded-lg border bg-card">
          {CHECKS.filter(({ key }) => key in data).map(({ key, good, label, ok, bad }) => {
            const passed = data[key] === good;
            return (
              <li key={key} className={ROW}>
                <p className="text-sm font-medium">{label}</p>
                <div className="grid justify-items-start gap-1">
                  {passed ? (
                    <Badge variant="accent">
                      <CheckIcon className="size-3" aria-hidden />
                      OK
                    </Badge>
                  ) : (
                    <Badge className="border-destructive/40 text-destructive">
                      <TriangleAlertIcon className="size-3" aria-hidden />
                      Needs attention
                    </Badge>
                  )}
                  <p className="text-sm text-muted-foreground">{passed ? ok : bad}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
      <section aria-labelledby="status-details">
        <h2 id="status-details" className="mb-3 text-sm font-medium text-muted-foreground">
          Found on the server
        </h2>
        <dl className="grid divide-y rounded-lg border bg-card">
          {DETAILS.filter(({ key }) => data[key]).map(({ key, label, setting }) => (
            <div key={key} className={ROW}>
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="grid gap-1 text-sm">
                <span className="font-mono break-all">{data[key]}</span>
                {setting && config && config[setting] !== data[key] && (
                  <span className="text-destructive">
                    Settings has {config[setting] || "nothing"} here instead.
                  </span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
