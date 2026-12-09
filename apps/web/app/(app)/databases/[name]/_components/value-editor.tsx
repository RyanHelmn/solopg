"use client";

import { useState, type KeyboardEvent } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { isJsonType } from "../_lib/column-types";
import { formatJsonText, jsonError } from "../_lib/json-format";
import type { Cell, Column } from "../_lib/types";
import { CopyValueButton } from "./copy-value-button";
import { JsonField } from "./json-field";

type Props = { column: Column; value: Cell; nullable: boolean; onApply: (value: Cell) => void; onCancel: () => void };

export function ValueEditor({ column, value, nullable, onApply, onCancel }: Props) {
  const json = isJsonType(column.type);
  const initialText = value === null ? "" : column.type === "jsonb" ? formatJsonText(value) : value;
  const [text, setText] = useState(initialText);
  const [isNull, setIsNull] = useState(value === null);
  const error = json && !isNull ? jsonError(text) : null;
  const changed = isNull ? value !== null : value === null || text !== initialText;
  const apply = () => {
    if (error) return;
    if (changed) onApply(isNull ? null : text);
    else onCancel();
  };
  const edit = (next: string) => {
    setText(next);
    setIsNull(false);
  };
  const label = `Value of ${column.name}`;
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      apply();
    }
  };
  return (
    <div className="grid gap-2">
      {json ? (
        <JsonField value={text} readOnly={false} ariaLabel={label} onChange={edit} onSubmit={apply} />
      ) : (
        <Textarea
          aria-label={label}
          rows={8}
          value={text}
          placeholder={isNull ? "NULL" : undefined}
          onChange={(event) => edit(event.target.value)}
          onKeyDown={onKeyDown}
          className="resize-none text-sm"
        />
      )}
      {error && <p className="truncate text-[13px] text-destructive">{error}</p>}
      <div className="flex items-center gap-1">
        {value !== null && <CopyValueButton value={value} />}
        {nullable && (
          <Button
            type="button"
            variant="ghost"
            size="toolbar"
            aria-pressed={isNull}
            className={isNull ? "bg-muted" : undefined}
            onClick={() => {
              setText("");
              setIsNull(true);
            }}
          >
            NULL
          </Button>
        )}
        {json && (
          <Button type="button" variant="ghost" size="toolbar" onClick={() => edit(formatJsonText(text))}>
            Format
          </Button>
        )}
        <Button type="button" variant="ghost" size="toolbar" className="ml-auto" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="button" size="toolbar" disabled={error !== null} onClick={apply}>
          Apply
        </Button>
      </div>
    </div>
  );
}
