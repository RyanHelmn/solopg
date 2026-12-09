import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { flipSave, type SaveEntry } from "../_lib/saves";
import type { SaveResult } from "../_lib/staged";

export function useUndoSave(name: string) {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: (entry: SaveEntry) =>
      api<SaveResult>(`/databases/${encodeURIComponent(name)}/explorer/changes`, { method: "POST", body: entry.undo }),
    onSuccess: async ({ undo }, entry) => {
      flipSave(name, entry.id, undo);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["explorer", name, "rows"] }),
        queryClient.invalidateQueries({ queryKey: ["explorer", name, "schema"] }),
      ]);
      toast.success(`${entry.undone ? "Redid" : "Undid"} save to ${entry.table}`);
    },
    onError: (_error, entry) => {
      toast.error(`Could not ${entry.undone ? "redo" : "undo"} save to ${entry.table}`);
    },
  });
  return {
    run: mutation.mutate,
    pending: mutation.isPending,
    failure: mutation.error && mutation.variables ? { id: mutation.variables.id, message: mutation.error.message } : null,
  };
}
