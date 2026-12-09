import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { ImportEntry, ImportState } from "../types";

export function useImports() {
  const client = useQueryClient();
  return useQuery({
    queryKey: ["imports"],
    queryFn: async () => {
      const before = client.getQueryData<ImportEntry[]>(["imports"]);
      const entries = await api<ImportEntry[]>("/imports");
      const finished = before?.some(
        (b) => b.state === "running" && entries.find((e) => e.name === b.name)?.state !== "running",
      );
      if (finished) void client.invalidateQueries({ queryKey: ["databases"] });
      return entries;
    },
    refetchInterval: (query) => (query.state.data?.some((e) => e.state === "running") ? 3000 : false),
  });
}

export function useStartImport() {
  const client = useQueryClient();
  return useMutation({
    gcTime: 0,
    mutationFn: (input: { name: string; url: string }) => api("/imports", { method: "POST", body: input }),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: ["imports"] }),
        client.invalidateQueries({ queryKey: ["databases"] }),
      ]),
  });
}

export function useDismissImport() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => api(`/imports/${encodeURIComponent(name)}`, { method: "DELETE" }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["imports"] }),
  });
}

export function useImportLog(name: string) {
  return useQuery({
    queryKey: ["imports", name],
    queryFn: () => api<{ state: ImportState; log: string }>(`/imports/${encodeURIComponent(name)}`),
    refetchInterval: (query) => (query.state.data?.state === "running" ? 3000 : false),
  });
}
