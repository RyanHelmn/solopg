"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircleIcon, PlusIcon } from "lucide-react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCreateTable } from "../_hooks/use-create-table";
import { BLANK_COLUMN, createTableSql, enumTypes, type NewTable, newTableSchema, referenceTargets } from "../_lib/create-table";
import type { SchemaTable } from "../_lib/types";
import { NewTableColumn } from "./new-table-column";

type Props = { name: string; schema: string; tables: SchemaTable[]; onCreated: (key: string) => void; onCancel: () => void };

const HEADINGS = ["Name", "Type", "Default", "Key", "Null", "Unique", "Array", "References", ""];

export function NewTablePane({ name, schema, tables, onCreated, onCancel }: Props) {
  const create = useCreateTable(name);
  const targets = referenceTargets(tables);
  const enums = enumTypes(tables);
  const {
    register,
    control,
    setValue,
    handleSubmit,
    formState: { errors },
  } = useForm<NewTable>({
    resolver: zodResolver(newTableSchema),
    defaultValues: {
      schema,
      name: "",
      columns: [
        { ...BLANK_COLUMN, name: "id", type: "bigint", default: "identity", primaryKey: true, nullable: false },
        { ...BLANK_COLUMN, name: "created_at", type: "timestamptz", default: "now", nullable: false },
      ],
    },
  });
  const { fields, append, remove } = useFieldArray({ control, name: "columns" });
  const values = useWatch({ control }) as NewTable;
  const pending = create.isPending;
  return (
    <form
      aria-label="New table"
      noValidate
      className="flex h-full min-h-0 flex-col"
      onSubmit={handleSubmit((table) =>
        create.mutate(createTableSql(table, targets), {
          onSuccess: () => {
            const key = `${schema}.${table.name.trim()}`;
            toast.success(`Created ${key}`);
            onCreated(key);
          },
        }),
      )}
    >
      <div className="flex items-center gap-2 border-b px-4 py-2">
        <span className="text-sm text-muted-foreground">New table</span>
        <span className="text-sm text-muted-foreground">{schema}.</span>
        <Input aria-label="Table name" placeholder="table_name" autoComplete="off" autoFocus className="h-8 max-w-64" disabled={pending} aria-invalid={!!errors.name} {...register("name")} />
        <p className="text-sm text-destructive empty:hidden">{errors.name?.message}</p>
        <div className="ml-auto flex gap-2">
          <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={pending}>
            {pending && <LoaderCircleIcon className="animate-spin" aria-hidden />}
            Create table
          </Button>
        </div>
      </div>
      <div className="grid min-h-0 flex-1 content-start gap-8 overflow-auto p-4">
        <div className="grid content-start gap-3">
          <ul className="grid min-w-[50rem] grid-cols-[minmax(9rem,1.3fr)_10rem_9rem_2.5rem_2.5rem_3.5rem_2.5rem_minmax(9rem,1fr)_2rem] gap-x-2">
            <li aria-hidden className="col-span-full grid grid-cols-subgrid pb-2 text-xs text-muted-foreground">
              {HEADINGS.map((heading, index) => (
                <span key={index} className={index > 2 && index < 7 ? "text-center" : undefined}>
                  {heading}
                </span>
              ))}
            </li>
            {fields.map((field, index) => (
              <NewTableColumn
                key={field.id}
                index={index}
                control={control}
                register={register}
                setValue={setValue}
                errors={errors}
                targets={targets}
                enums={enums}
                disabled={pending}
                onRemove={fields.length > 1 ? () => remove(index) : null}
              />
            ))}
          </ul>
          <Button type="button" variant="outline" size="sm" className="w-fit" disabled={pending} onClick={() => append(BLANK_COLUMN)}>
            <PlusIcon aria-hidden />
            Add column
          </Button>
          {create.error && (
            <pre role="alert" className="rounded-md border border-destructive/40 bg-muted p-3 font-mono text-xs whitespace-pre-wrap text-destructive">
              {create.error.message}
            </pre>
          )}
        </div>
        <aside className="grid max-w-3xl content-start gap-3">
          <details>
            <summary className="w-fit cursor-pointer rounded-sm text-xs text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring">SQL that will run</summary>
            <pre aria-label="SQL that will run" tabIndex={0} className="mt-2 overflow-auto rounded-md border bg-muted p-3 font-mono text-xs whitespace-pre-wrap">
              {createTableSql(values, targets)}
            </pre>
          </details>
          <p className="text-xs text-muted-foreground">
            For your app’s own tables we recommend migrations in code (Prisma, Drizzle and the like), so every change is versioned and repeatable. This is for quick tables and trying
            things out.
          </p>
        </aside>
      </div>
    </form>
  );
}
