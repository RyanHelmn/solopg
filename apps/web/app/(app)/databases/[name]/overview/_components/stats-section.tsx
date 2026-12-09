"use client";

import { QueryError } from "@/components/query-error";
import { useStats } from "../_hooks/use-stats";
import { formatBytes } from "../_lib/format-bytes";
import { OverviewSkeleton } from "./overview-skeleton";
import { SlowQueries } from "./slow-queries";
import { StatTile } from "./stat-tile";

export function StatsSection({ name }: { name: string }) {
  const { data, error, isPending, refetch } = useStats(name);
  if (error) return <QueryError title="Could not load the statistics" error={error} onRetry={() => refetch()} />;
  if (isPending) return <OverviewSkeleton />;
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <StatTile label="Size" value={formatBytes(data.sizeBytes)} />
        <StatTile label="Open connections" value={data.connections.toLocaleString("en-US")} />
      </div>
      <section aria-labelledby="slow-queries" className="grid gap-3">
        <h2 id="slow-queries" className="text-sm font-semibold">
          Slowest queries
        </h2>
        <SlowQueries queries={data.slowQueries} />
      </section>
    </>
  );
}
