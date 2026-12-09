import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";

export type Restore = { state: "none" | "running" | "done" | "failed"; log: string };

export function useRestore(name: string, onDone?: () => void) {
  const client = useQueryClient();
  return useQuery({
    queryKey: ["restore", name],
    queryFn: async () => {
      const before = client.getQueryData<Restore>(["restore", name]);
      const now = await api<Restore>(`/databases/${name}/restore`);
      if (before?.state === "running" && now.state !== "running") {
        void client.invalidateQueries({ queryKey: ["databases"] });
        if (now.state === "done") {
          toast.success(now.log.includes(`${name}_restored holds`) ? `${name}_restored is ready` : `${name} was restored`);
          onDone?.();
        }
        if (now.state === "failed") toast.error(`Restoring ${name} failed`);
      }
      return now;
    },
    refetchInterval: (query) => (query.state.data?.state === "running" ? 3000 : false),
  });
}

export function useStartRestore(name: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: { time: string; replace: boolean }) => api(`/databases/${name}/restore`, { method: "POST", body }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["restore", name] }),
  });
}
