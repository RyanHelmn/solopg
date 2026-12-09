"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { FILTER_LABELS, FILTER_OPS, needsValue, type Filter } from "../_lib/filters";
import type { SchemaColumn } from "../_lib/types";

const schema = z
  .object({ column: z.string().min(1, "Choose a column."), op: z.enum(FILTER_OPS), value: z.string() })
  .refine((values) => !needsValue(values.op) || values.value !== "", { path: ["value"], message: "Enter a value." });

type Values = z.infer<typeof schema>;

type Props = { columns: SchemaColumn[]; onAdd: (filter: Filter) => void };

export function AddFilterForm({ columns, onAdd }: Props) {
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { column: columns[0]?.name ?? "", op: "eq", value: "" },
  });
  const op = watch("op");
  return (
    <form
      className="grid gap-3"
      onSubmit={handleSubmit(({ column, op, value }) => onAdd(needsValue(op) ? { column, op, value } : { column, op }))}
    >
      <div className="grid gap-1.5">
        <Label htmlFor="filter-column">Column</Label>
        <NativeSelect id="filter-column" {...register("column")}>
          {columns.map((column) => (
            <option key={column.name} value={column.name}>
              {column.name}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="filter-op">Operator</Label>
        <NativeSelect id="filter-op" {...register("op")}>
          {FILTER_OPS.map((value) => (
            <option key={value} value={value}>
              {FILTER_LABELS[value]}
            </option>
          ))}
        </NativeSelect>
      </div>
      {needsValue(op) && (
        <div className="grid gap-1.5">
          <Label htmlFor="filter-value">Value</Label>
          <Input id="filter-value" autoComplete="off" aria-invalid={errors.value ? true : undefined} {...register("value")} />
          {errors.value && <p className="text-[13px] text-destructive">{errors.value.message}</p>}
        </div>
      )}
      <Button type="submit" size="sm">
        Apply filter
      </Button>
    </form>
  );
}
