"use client";

import { type Control, Controller } from "react-hook-form";
import { Checkbox } from "@/components/ui/checkbox";
import type { NewTable } from "../_lib/create-table";

type Props = { control: Control<NewTable>; index: number; flag: "primaryKey" | "nullable" | "unique" | "array"; label: string; disabled: boolean };

export function ColumnFlag({ control, index, flag, label, disabled }: Props) {
  return (
    <div className="flex h-8 items-center justify-center">
      <Controller
        control={control}
        name={`columns.${index}.${flag}`}
        render={({ field }) => <Checkbox aria-label={label} checked={field.value} disabled={disabled} onCheckedChange={(checked) => field.onChange(checked === true)} />}
      />
    </div>
  );
}
