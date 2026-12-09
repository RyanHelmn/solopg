"use client";

import { cn } from "@/lib/utils";
import { formatDuration, runSummary } from "../_lib/results";
import type { RunOutcome } from "../_lib/types";
import { ErrorPanel } from "./error-panel";
import { ResultsEmpty } from "./results-empty";
import { ResultTabs } from "./result-tabs";

function announcement(outcome: RunOutcome | null) {
  if (!outcome) return "";
  if (outcome.kind === "results") return runSummary(outcome.results, outcome.durationMs);
  if (outcome.kind === "sql-error") return `Run failed after ${formatDuration(outcome.durationMs)}: ${outcome.error.message}`;
  return `Run failed: ${outcome.message}`;
}

export function ResultsPane({ outcome, runId, running }: { outcome: RunOutcome | null; runId: number; running: boolean }) {
  return (
    <section aria-label="Results" aria-busy={running} className="h-full min-h-0">
      <p aria-live="polite" className="sr-only">
        {running ? "" : announcement(outcome)}
      </p>
      <div className={cn("h-full min-h-0 overflow-auto transition-opacity", running && "opacity-60")}>
        {outcome === null && <ResultsEmpty />}
        {outcome?.kind === "results" && <ResultTabs key={runId} results={outcome.results} durationMs={outcome.durationMs} />}
        {outcome?.kind === "sql-error" && (
          <ErrorPanel
            message={outcome.error.message}
            detail={outcome.error.detail}
            hint={outcome.error.hint}
            location={outcome.location}
          />
        )}
        {outcome?.kind === "failed" && <ErrorPanel message={outcome.message} />}
      </div>
    </section>
  );
}
