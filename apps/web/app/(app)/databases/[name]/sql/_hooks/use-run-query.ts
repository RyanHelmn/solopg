import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/lib/api";
import { addHistory } from "../_lib/history";
import { errorLocation } from "../_lib/position";
import { changesSchema } from "../_lib/results";
import type { QueryResponse, RunOutcome, RunRequest } from "../_lib/types";

async function execute(name: string, { doc, from, to }: RunRequest): Promise<RunOutcome> {
  try {
    const response = await api<QueryResponse>(`/databases/${encodeURIComponent(name)}/explorer/query`, {
      method: "POST",
      body: { sql: doc.slice(from, to) },
    });
    if ("error" in response) {
      const { position } = response.error;
      const location = position === undefined ? null : errorLocation(doc, from, position);
      return { kind: "sql-error", error: response.error, durationMs: response.durationMs, location };
    }
    return { kind: "results", results: response.results, durationMs: response.durationMs };
  } catch (error) {
    return { kind: "failed", message: error instanceof Error ? error.message : "The query failed." };
  }
}

export function useRunQuery(name: string) {
  const queryClient = useQueryClient();
  const [outcome, setOutcome] = useState<RunOutcome | null>(null);
  const [runId, setRunId] = useState(0);
  const mutation = useMutation({
    mutationFn: (request: RunRequest) => execute(name, request),
    onSuccess: (result, { doc, from, to }) => {
      setOutcome(result);
      setRunId((id) => id + 1);
      addHistory(name, doc.slice(from, to), result.kind !== "results");
      if (result.kind === "results" && changesSchema(result.results)) {
        void queryClient.invalidateQueries({ queryKey: ["explorer", name] });
      }
    },
  });
  return { outcome, runId, running: mutation.isPending, run: mutation.mutate };
}
