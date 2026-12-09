"use client";

import { isJsonType } from "../_lib/column-types";
import { formatJsonText } from "../_lib/json-format";
import type { Cell, Column } from "../_lib/types";
import { CopyValueButton } from "./copy-value-button";
import { JsonField } from "./json-field";

export function ValueViewer({ column, value }: { column: Column; value: Cell }) {
  const label = `Value of ${column.name}`;
  return (
    <div className="grid gap-2">
      {value !== null && isJsonType(column.type) ? (
        <JsonField value={formatJsonText(value)} readOnly ariaLabel={label} />
      ) : (
        <pre
          tabIndex={0}
          aria-label={label}
          className="max-h-72 overflow-auto font-sans text-[13px] break-all whitespace-pre-wrap outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {value === null ? <span className="text-muted-foreground">NULL</span> : value}
        </pre>
      )}
      <div className="flex">{value !== null && <CopyValueButton value={value} />}</div>
    </div>
  );
}
