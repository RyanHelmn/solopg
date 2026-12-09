import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { recordSave, summarizeSave } from "../_lib/saves";
import {
  addNewRow,
  buildChanges,
  countChanges,
  deleteRows,
  editCell,
  editNewCell,
  emptyStaged,
  keyColumns,
  type ChangesBody,
  type Key,
  type SaveResult,
  type Staged,
} from "../_lib/staged";
import type { Cell, SchemaTable } from "../_lib/types";

type Store = { scope: string; staged: Staged; ticked: string[] };

const fresh = (scope: string): Store => ({ scope, staged: emptyStaged, ticked: [] });

export function useStagedChanges(name: string, table: SchemaTable, scope: string, onSaved: () => void) {
  const queryClient = useQueryClient();
  const names = keyColumns(table);
  const [store, setStore] = useState<Store>(() => fresh(scope));
  if (store.scope !== scope) setStore(fresh(scope));
  const { staged, ticked } = store.scope === scope ? store : fresh(scope);
  const update = (change: (current: Store) => Partial<Store>) =>
    setStore((previous) => {
      const current = previous.scope === scope ? previous : fresh(scope);
      return { ...current, ...change(current) };
    });

  const mutation = useMutation({
    mutationFn: ({ body }: { body: ChangesBody; scope: string }) =>
      api<SaveResult>(`/databases/${encodeURIComponent(name)}/explorer/changes`, { method: "POST", body }),
    onSuccess: async ({ updated, inserted, deleted, undo }) => {
      recordSave(name, { schema: undo.schema, table: undo.table, updated, inserted, deleted, undo });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["explorer", name, "rows"] }),
        queryClient.invalidateQueries({ queryKey: ["explorer", name, "schema"] }),
      ]);
      update(() => ({ staged: emptyStaged, ticked: [] }));
      onSaved();
      toast.success(`Saved to ${undo.table}: ${summarizeSave({ updated, inserted, deleted })}`);
    },
    onError: () => {
      toast.error("Could not save changes");
    },
  });

  return {
    staged,
    ticked,
    count: countChanges(staged),
    saving: mutation.isPending,
    error: mutation.variables?.scope === scope ? mutation.error : null,
    commit: (id: string, key: Key | null, column: string, value: Cell, original: Cell) =>
      update((current) => ({
        staged:
          key === null
            ? editNewCell(current.staged, Number(id.slice(1)), column, value)
            : editCell(current.staged, names, key, column, value, original),
      })),
    addRow: () => update((current) => ({ staged: addNewRow(current.staged) })),
    tick: (id: string, checked: boolean) =>
      update((current) => ({
        ticked: checked ? [...current.ticked.filter((other) => other !== id), id] : current.ticked.filter((other) => other !== id),
      })),
    setTicked: (ids: string[]) => update(() => ({ ticked: ids })),
    deleteTicked: () => update((current) => ({ staged: deleteRows(current.staged, names, current.ticked), ticked: [] })),
    discard: () => {
      mutation.reset();
      update(() => ({ staged: emptyStaged, ticked: [] }));
    },
    save: () => mutation.mutate({ body: buildChanges(table, staged), scope }),
  };
}

export type StagedChanges = ReturnType<typeof useStagedChanges>;
