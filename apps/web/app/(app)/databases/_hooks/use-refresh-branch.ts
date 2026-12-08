import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";

export function useRefreshBranch(parent: string, branch: string) {
  const client = useQueryClient();
  return useMutation({
    gcTime: 0,
    mutationFn: () => api<{ name: string }>(`/databases/${parent}/branches/${branch}/refresh`, { method: "POST" }),
    onSuccess: ({ name }) => {
      toast.success(`${name} refreshed from ${parent}`);
      return client.invalidateQueries({ queryKey: ["databases"] });
    },
  });
}
