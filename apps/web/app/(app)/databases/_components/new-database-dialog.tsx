"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { nameSchema, toName } from "@/lib/names";
import { useCreateDatabase } from "../_hooks/use-create-database";
import type { ConnectionUrls } from "../types";
import { MutationDialog } from "./mutation-dialog";

type Props = { onCreated: (created: ConnectionUrls & { name: string }) => void; onClose: () => void };

export function NewDatabaseDialog({ onCreated, onClose }: Props) {
  const create = useCreateDatabase();
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(z.object({ name: nameSchema })), defaultValues: { name: "" } });
  const typed = useWatch({ control, name: "name" });
  const name = toName(typed);
  return (
    <MutationDialog
      title="New database"
      description="Creates an empty database with its own user. Its connection strings are shown once it is ready."
      pending={create.isPending}
      progress="Creating the database."
      error={create.error}
      submitLabel="Create database"
      onSubmit={handleSubmit(({ name }) => create.mutate(name, { onSuccess: onCreated }))}
      onClose={onClose}
    >
      <div className="grid gap-2">
        <Label htmlFor="database-name">Database name</Label>
        <Input
          id="database-name"
          className="font-mono"
          autoComplete="off"
          disabled={create.isPending}
          aria-invalid={!!errors.name}
          aria-describedby="database-name-hint database-name-error"
          {...register("name")}
        />
        <p id="database-name-hint" className="text-sm text-muted-foreground">
          {name && name !== typed ? (
            <>
              Will be created as <span className="font-mono text-foreground">{name}</span>
            </>
          ) : (
            "Spaces and capitals are converted, so My Database becomes my_database."
          )}
        </p>
        <p id="database-name-error" className="text-sm text-destructive">
          {errors.name?.message}
        </p>
      </div>
    </MutationDialog>
  );
}
