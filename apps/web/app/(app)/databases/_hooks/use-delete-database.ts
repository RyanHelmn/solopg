import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";

export function useDeleteDatabase() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => api<void>(`/databases/${name}`, { method: "DELETE" }),
    onSuccess: (_data, name) => {
      toast.success(`Database ${name} deleted`);
      return client.invalidateQueries({ queryKey: ["databases"] });
    },
  });
}
