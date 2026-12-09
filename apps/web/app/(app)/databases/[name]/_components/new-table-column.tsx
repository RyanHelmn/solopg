"use client";

import { XIcon } from "lucide-react";
import { type Control, type FieldErrors, type UseFormRegister, type UseFormSetValue, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { COLUMN_TYPES, CUSTOM, DEFAULT_LABELS, defaultKinds, NEW_ENUM, type NewTable, ON_DELETE, type ReferenceTarget, VECTOR } from "../_lib/create-table";
import { ColumnFlag } from "./column-flag";

type Props = {
  index: number;
  control: Control<NewTable>;
  register: UseFormRegister<NewTable>;
  setValue: UseFormSetValue<NewTable>;
  errors: FieldErrors<NewTable>;
  targets: ReferenceTarget[];
  enums: string[];
  disabled: boolean;
  onRemove: (() => void) | null;
};

export function NewTableColumn({ index, control, register, setValue, errors, targets, enums, disabled, onRemove }: Props) {
  const column = useWatch({ control, name: `columns.${index}` });
  const issues = errors.columns?.[index];
  const number = index + 1;
  const fitDefault = (type: string) => {
    if (!defaultKinds(type).includes(column.default)) setValue(`columns.${index}.default`, "none");
  };
  const followReference = (key: string) => {
    const target = targets.find((candidate) => candidate.key === key);
    if (!target) return;
    const known = COLUMN_TYPES.includes(target.type) || enums.includes(target.type);
    setValue(`columns.${index}.type`, known ? target.type : CUSTOM);
    if (!known) setValue(`columns.${index}.customType`, target.type);
    fitDefault(target.type);
  };
  return (
    <li className="col-span-full grid grid-cols-subgrid items-start border-t py-2">
      <Input aria-label={`Column ${number} name`} placeholder="column_name" autoComplete="off" className="h-8" disabled={disabled} aria-invalid={!!issues?.name} {...register(`columns.${index}.name`)} />
      <div className="grid gap-1.5">
        <NativeSelect aria-label={`Column ${number} type`} className="h-8" disabled={disabled} {...register(`columns.${index}.type`, { onChange: (event) => fitDefault(event.target.value) })}>
          {COLUMN_TYPES.map((type) => (
            <option key={type}>{type}</option>
          ))}
          {enums.length > 0 && (
            <optgroup label="Enums in this database">
              {enums.map((type) => (
                <option key={type}>{type}</option>
              ))}
            </optgroup>
          )}
          <optgroup label="More">
            <option value={VECTOR}>vector</option>
            <option value={NEW_ENUM}>New enum…</option>
            <option value={CUSTOM}>Other…</option>
          </optgroup>
        </NativeSelect>
        {column.type === VECTOR && (
          <Input
            aria-label={`Column ${number} vector dimensions`}
            placeholder="1536"
            inputMode="numeric"
            autoComplete="off"
            className="h-8"
            disabled={disabled}
            aria-invalid={!!issues?.dimensions}
            {...register(`columns.${index}.dimensions`)}
          />
        )}
        {column.type === NEW_ENUM && (
          <Input
            aria-label={`Column ${number} enum values`}
            placeholder="draft, published"
            autoComplete="off"
            className="h-8"
            disabled={disabled}
            aria-invalid={!!issues?.enumValues}
            {...register(`columns.${index}.enumValues`)}
          />
        )}
        {column.type === CUSTOM && (
          <Input
            aria-label={`Column ${number} type, written out`}
            placeholder="varchar(255)"
            autoComplete="off"
            className="h-8"
            disabled={disabled}
            aria-invalid={!!issues?.customType}
            {...register(`columns.${index}.customType`)}
          />
        )}
      </div>
      <div className="grid gap-1.5">
        <NativeSelect aria-label={`Column ${number} default`} className="h-8" disabled={disabled} {...register(`columns.${index}.default`)}>
          {defaultKinds(column.type).map((kind) => (
            <option key={kind} value={kind}>
              {DEFAULT_LABELS[kind]}
            </option>
          ))}
        </NativeSelect>
        {column.default === "custom" && (
          <Input
            aria-label={`Column ${number} default expression`}
            placeholder="0 or 'draft'"
            autoComplete="off"
            className="h-8"
            disabled={disabled}
            aria-invalid={!!issues?.defaultValue}
            {...register(`columns.${index}.defaultValue`)}
          />
        )}
      </div>
      <ColumnFlag control={control} index={index} flag="primaryKey" label={`Column ${number} is a primary key`} disabled={disabled} />
      <ColumnFlag control={control} index={index} flag="nullable" label={`Column ${number} is nullable`} disabled={disabled || column.primaryKey} />
      <ColumnFlag control={control} index={index} flag="unique" label={`Column ${number} is unique`} disabled={disabled} />
      <ColumnFlag control={control} index={index} flag="array" label={`Column ${number} is an array`} disabled={disabled} />
      <div className="grid gap-1.5">
        <NativeSelect
          aria-label={`Column ${number} references`}
          className="h-8"
          disabled={disabled || targets.length === 0}
          {...register(`columns.${index}.references`, { onChange: (event) => followReference(event.target.value) })}
        >
          <option value="">None</option>
          {targets.map((target) => (
            <option key={target.key} value={target.key}>
              {target.key} ({target.column})
            </option>
          ))}
        </NativeSelect>
        {column.references !== "" && (
          <NativeSelect aria-label={`Column ${number} on delete`} className="h-8" disabled={disabled} {...register(`columns.${index}.onDelete`)}>
            {ON_DELETE.map((action) => (
              <option key={action} value={action}>
                On delete: {action}
              </option>
            ))}
          </NativeSelect>
        )}
      </div>
      <Button type="button" variant="ghost" size="sm" className="px-2" aria-label={`Remove column ${number}`} disabled={disabled || !onRemove} onClick={() => onRemove?.()}>
        <XIcon aria-hidden />
      </Button>
      <p className="col-span-full text-sm text-destructive empty:hidden">{issues?.name?.message ?? issues?.customType?.message ?? issues?.dimensions?.message ?? issues?.enumValues?.message ?? issues?.defaultValue?.message}</p>
    </li>
  );
}
