import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";

const RESTART_KEYS = ["PRIVATE_HOST", "API_PORT", "WEB_PORT"];

export function useUpdateSettings() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (changes: { key: string; value: string }[]) => {
      const ordered = [...changes].sort(
        (a, b) => RESTART_KEYS.indexOf(a.key) - RESTART_KEYS.indexOf(b.key),
      );
      for (const body of ordered) await api("/config", { method: "PATCH", body });
    },
    onSuccess: (_, changes) =>
      toast.success(
        changes.some(({ key }) => RESTART_KEYS.includes(key))
          ? "Settings saved. The API and dashboard are restarting."
          : "Settings saved",
      ),
    onSettled: () => client.invalidateQueries({ queryKey: ["config"] }),
  });
}
