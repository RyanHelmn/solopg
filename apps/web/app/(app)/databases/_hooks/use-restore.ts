import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

export type Restore = { state: "none" | "running" | "done" | "failed"; log: string };

export function useRestore(name: string) {
  const client = useQueryClient();
  return useQuery({
    queryKey: ["restore", name],
    queryFn: async () => {
      const before = client.getQueryData<Restore>(["restore", name]);
      const now = await api<Restore>(`/databases/${name}/restore`);
      if (before?.state === "running" && now.state !== "running") void client.invalidateQueries({ queryKey: ["databases"] });
      return now;
    },
    refetchInterval: (query) => (query.state.data?.state === "running" ? 3000 : false),
  });
}

export function useStartRestore(name: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (time: string) => api(`/databases/${name}/restore`, { method: "POST", body: { time } }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["restore", name] }),
  });
}
