import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/lib/api";
import { tableKey } from "../_lib/explorer-url";
import { recordSave } from "../_lib/saves";
import {
  MAX_CHANGES,
  addNewRow,
  buildChanges,
  countChanges,
  deleteRows,
  editCell,
  editNewCell,
  emptyStaged,
  selectableIds,
  type ChangesBody,
  type SaveResult,
  type Staged,
} from "../_lib/staged";
import type { Cell, RowsPage, SchemaTable } from "../_lib/types";

type Store = { key: string; staged: Staged; ticked: string[] };

export function useStagedChanges(name: string, table: SchemaTable, page: RowsPage | undefined) {
  const queryClient = useQueryClient();
  const key = tableKey(table);
  const [store, setStore] = useState<Store>({ key, staged: emptyStaged, ticked: [] });
  const { staged, ticked } = store.key === key ? store : { staged: emptyStaged, ticked: [] };
  const update = (change: (current: Omit<Store, "key">) => Partial<Omit<Store, "key">>) =>
    setStore((previous) => {
      const current = previous.key === key ? previous : { key, staged: emptyStaged, ticked: [] };
      return { ...current, ...change(current) };
    });

  const mutation = useMutation({
    mutationFn: (body: ChangesBody) =>
      api<SaveResult>(`/databases/${encodeURIComponent(name)}/explorer/changes`, { method: "POST", body }),
    onSuccess: async ({ updated, inserted, deleted, undo }) => {
      recordSave(name, { schema: undo.schema, table: undo.table, updated, inserted, deleted, undo });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["explorer", name, "rows"] }),
        queryClient.invalidateQueries({ queryKey: ["explorer", name, "schema"] }),
      ]);
      update(() => ({ staged: emptyStaged, ticked: [] }));
    },
  });

  const count = countChanges(staged);
  return {
    staged,
    ticked,
    count,
    tooMany: count > MAX_CHANGES,
    saving: mutation.isPending,
    error: mutation.error,
    commit: (id: string, col: number, value: Cell) => {
      if (id.startsWith("n")) return update((current) => ({ staged: editNewCell(current.staged, Number(id.slice(1)), col, value) }));
      const row = Number(id.slice(1));
      update((current) => ({ staged: editCell(current.staged, row, col, value, page?.rows[row]?.[col] ?? null) }));
    },
    addRow: () => update((current) => ({ staged: addNewRow(current.staged) })),
    tick: (id: string, checked: boolean) =>
      update((current) => ({ ticked: checked ? [...current.ticked, id] : current.ticked.filter((other) => other !== id) })),
    tickAll: (checked: boolean) => update((current) => ({ ticked: checked && page ? selectableIds(page, current.staged) : [] })),
    deleteTicked: () => update((current) => ({ staged: deleteRows(current.staged, current.ticked), ticked: [] })),
    discard: () => {
      mutation.reset();
      update(() => ({ staged: emptyStaged, ticked: [] }));
    },
    save: () => page && mutation.mutate(buildChanges(table, page, staged)),
  };
}

export type StagedChanges = ReturnType<typeof useStagedChanges>;
