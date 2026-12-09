import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";
import type { ConnectionUrls } from "../types";

export function useRotatePassword(database: string) {
  const client = useQueryClient();
  return useMutation({
    gcTime: 0,
    mutationFn: () => api<ConnectionUrls>(`/databases/${encodeURIComponent(database)}/password`, { method: "POST" }),
    onSuccess: () => {
      toast.success(`New password set for ${database}`);
      return client.invalidateQueries({ queryKey: ["connection-urls", database] });
    },
  });
}
