"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { branchNameSchema, toName } from "@/lib/names";
import type { ConnectionUrls } from "../types";
import { useCreateBranch } from "../_hooks/use-create-branch";
import { MutationDialog } from "./mutation-dialog";

type Props = {
  database: string;
  canExpose: boolean;
  onCreated: (created: ConnectionUrls & { name: string; exposed: boolean }) => void;
  onClose: () => void;
};

export function NewBranchDialog({ database, canExpose, onCreated, onClose }: Props) {
  const create = useCreateBranch(database);
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(z.object({ name: branchNameSchema(database), expose: z.boolean() })),
    defaultValues: { name: "", expose: false },
  });
  const name = toName(useWatch({ control, name: "name" }));
  return (
    <MutationDialog
      title={`New branch of ${database}`}
      description={`Copies ${database} into a new database with its own user. Its connection strings are shown once it is ready.`}
      pending={create.isPending}
      progress={`Copying ${database}. A large database can take several minutes.`}
      error={create.error}
      submitLabel="Create branch"
      onSubmit={handleSubmit((values) => create.mutate(values, { onSuccess: (created) => onCreated({ ...created, exposed: values.expose }) }))}
      onClose={onClose}
    >
      <div className="grid gap-2">
        <Label htmlFor="branch-name">Branch name</Label>
        <Input
          id="branch-name"
          className="font-mono"
          autoComplete="off"
          disabled={create.isPending}
          aria-invalid={!!errors.name}
          aria-describedby="branch-name-hint branch-name-error"
          {...register("name")}
        />
        <p id="branch-name-hint" className="text-sm text-muted-foreground">
          Will be created as{" "}
          <span className="font-mono text-foreground">
            {database}_{name || "<branch>"}
          </span>
        </p>
        <p id="branch-name-error" className="text-sm text-destructive">
          {errors.name?.message}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <Controller
          control={control}
          name="expose"
          render={({ field }) => (
            <Checkbox
              id="branch-expose"
              checked={field.value}
              disabled={create.isPending || !canExpose}
              onCheckedChange={(checked) => field.onChange(checked === true)}
            />
          )}
        />
        <Label htmlFor="branch-expose" className="font-normal">
          Expose this branch to the internet
          {!canExpose && <span className="text-muted-foreground"> (set a public hostname in Settings first)</span>}
        </Label>
      </div>
    </MutationDialog>
  );
}
