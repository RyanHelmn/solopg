import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { QueryResponse } from "../sql/_lib/types";

export function useCreateTable(name: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (sql: string) => {
      const response = await api<QueryResponse>(`/databases/${encodeURIComponent(name)}/explorer/query`, { method: "POST", body: { sql } });
      if ("error" in response) {
        const { message, detail, hint } = response.error;
        const vector = /type "?vector"? does not exist/.test(message) ? "Switch on the vector extension in this database's Overview tab first." : undefined;
        throw new Error([message, detail, hint, vector].filter(Boolean).join("\n"));
      }
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ["explorer", name, "schema"] }),
  });
}
