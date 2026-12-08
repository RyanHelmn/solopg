import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";
import type { ConnectionUrls } from "../types";

export function useCreateDatabase() {
  const client = useQueryClient();
  return useMutation({
    gcTime: 0,
    mutationFn: (name: string) =>
      api<ConnectionUrls & { name: string }>("/databases", { method: "POST", body: { name } }),
    onSuccess: ({ name }) => {
      toast.success(`Database ${name} created`);
      return client.invalidateQueries({ queryKey: ["databases"] });
    },
  });
}
