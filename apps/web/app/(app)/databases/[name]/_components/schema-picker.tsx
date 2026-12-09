"use client";

import { NativeSelect } from "@/components/ui/native-select";

type Props = { schemas: string[]; value: string; onChange: (schema: string) => void };

export function SchemaPicker({ schemas, value, onChange }: Props) {
  return (
    <div className="mx-3 mt-3">
      <NativeSelect aria-label="Schema" value={value} onChange={(event) => onChange(event.target.value)} className="h-8">
        {schemas.map((schema) => (
          <option key={schema} value={schema}>
            {schema}
          </option>
        ))}
      </NativeSelect>
    </div>
  );
}
