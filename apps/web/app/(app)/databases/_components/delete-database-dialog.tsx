"use client";

import { useDeleteDatabase } from "../_hooks/use-delete-database";
import { TypeNameDialog } from "./type-name-dialog";

export function DeleteDatabaseDialog({ name, onClose }: { name: string; onClose: () => void }) {
  const remove = useDeleteDatabase();
  return (
    <TypeNameDialog
      name={name}
      title={`Delete ${name}`}
      description="This permanently deletes the database and all of its data. It cannot be undone."
      submitLabel="Delete database"
      pending={remove.isPending}
      progress={`Deleting ${name}.`}
      error={remove.error}
      onConfirm={() => remove.mutate(name, { onSuccess: onClose })}
      onClose={onClose}
    />
  );
}
