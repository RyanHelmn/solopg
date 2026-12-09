"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { nameSchema, toName } from "@/lib/names";
import { useStartImport } from "../_hooks/use-imports";
import { MutationDialog } from "./mutation-dialog";

const schema = z.object({
  name: nameSchema,
  url: z.string().trim().regex(/^postgres(ql)?:\/\//, "Enter a connection string that starts with postgres:// or postgresql://."),
});

export function ImportDialog({ onClose }: { onClose: () => void }) {
  const start = useStartImport();
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { name: "", url: "" } });
  const typed = useWatch({ control, name: "name" });
  const name = toName(typed);
  return (
    <MutationDialog
      title="Import a database"
      description="Copies a database from another PostgreSQL server into a new database here."
      pending={start.isPending}
      progress="Starting the import."
      error={start.error}
      submitLabel="Start import"
      onSubmit={handleSubmit((values) => start.mutate(values, { onSuccess: onClose }))}
      onClose={onClose}
    >
      <div className="grid gap-2">
        <Label htmlFor="import-name">Database name</Label>
        <Input
          id="import-name"
          autoComplete="off"
          disabled={start.isPending}
          aria-invalid={!!errors.name}
          aria-describedby="import-name-hint import-name-error"
          {...register("name")}
        />
        <p id="import-name-hint" className="text-sm text-muted-foreground">
          {name && name !== typed ? (
            <>
              Will be created as <span className="text-foreground">{name}</span>
            </>
          ) : (
            "Spaces and capitals are converted, so My Database becomes my_database."
          )}
        </p>
        <p id="import-name-error" className="text-sm text-destructive">
          {errors.name?.message}
        </p>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="import-url">Connection string</Label>
        <Input
          id="import-url"
          type="password"
          autoComplete="off"
          disabled={start.isPending}
          aria-invalid={!!errors.url}
          aria-describedby="import-url-hint import-url-error"
          {...register("url")}
        />
        <p id="import-url-hint" className="text-sm text-muted-foreground">
          The direct connection string of the database to copy, from Neon, Supabase or any PostgreSQL server. It is used once and not stored.
        </p>
        <p id="import-url-error" className="text-sm text-destructive">
          {errors.url?.message}
        </p>
      </div>
    </MutationDialog>
  );
}
