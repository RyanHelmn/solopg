import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";

export function useSetExposed(name: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (exposed: boolean) => api<void>(`/databases/${name}/expose`, { method: exposed ? "POST" : "DELETE" }),
    onSuccess: (_data, exposed) => {
      toast.success(exposed ? `${name} is now exposed. Its public connection strings are under Connection strings.` : `${name} is now private`);
      return client.invalidateQueries({ queryKey: ["databases"] });
    },
  });
}
