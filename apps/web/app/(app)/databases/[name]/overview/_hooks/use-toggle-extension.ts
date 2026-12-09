import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";

export function useToggleExtension(database: string, extension: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (enabled: boolean) =>
      api<void>(`/databases/${encodeURIComponent(database)}/extensions/${encodeURIComponent(extension)}`, {
        method: enabled ? "PUT" : "DELETE",
      }),
    onSuccess: (_data, enabled) => {
      toast.success(`${extension} is now ${enabled ? "on" : "off"}`);
      return client.invalidateQueries({ queryKey: ["databases", database, "extensions"] });
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });
}
