import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";
import type { ConnectionUrls } from "../types";

export function useCreateBranch(database: string) {
  const client = useQueryClient();
  return useMutation({
    gcTime: 0,
    mutationFn: (input: { name: string; expose: boolean }) =>
      api<ConnectionUrls & { name: string }>(`/databases/${database}/branches`, { method: "POST", body: input }),
    onSuccess: ({ name }) => {
      toast.success(`Branch ${name} created`);
      return client.invalidateQueries({ queryKey: ["databases"] });
    },
  });
}
