"use client";

import { CalendarIcon } from "lucide-react";
import { useRef, useState, type KeyboardEvent } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { applyPickedDate, pickerKind, toPickerValue } from "../_lib/picked-date";
import type { Cell } from "../_lib/types";
import { invalidReason } from "../_lib/value-check";

type Props = {
  initial: string;
  original: Cell;
  type: string;
  nullable: boolean;
  numeric: boolean;
  ariaLabel: string;
  onDone: (value: Cell | undefined, refocus: boolean, step?: 1 | -1) => void;
};

const iconButton = "rounded px-1 text-xs leading-5 text-muted-foreground hover:bg-muted hover:text-foreground";

export function CellEditor({ initial, original, type, nullable, numeric, ariaLabel, onDone }: Props) {
  const [text, setText] = useState(initial);
  const [touched, setTouched] = useState(initial !== (original ?? ""));
  const [error, setError] = useState<string | null>(null);
  const finished = useRef(false);
  const field = useRef<HTMLInputElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const kind = pickerKind(type);
  const finish = (value: Cell | undefined, refocus: boolean, step?: 1 | -1) => {
    if (finished.current) return;
    finished.current = true;
    onDone(value, refocus, step);
  };
  const commit = (refocus: boolean, step?: 1 | -1) => {
    const reason = touched ? invalidReason(type, text) : null;
    if (reason && refocus) {
      setError(reason);
      toast.error(reason, { id: "cell-value" });
    } else finish(touched && !reason ? text : undefined, refocus, step);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Enter") commit(true);
    else if (event.key === "Tab") commit(true, event.shiftKey ? -1 : 1);
    else if (event.key === "Escape") finish(undefined, true);
    else return;
    event.preventDefault();
  };
  return (
    <>
      <input
        ref={field}
        autoFocus
        aria-label={ariaLabel}
        autoComplete="off"
        aria-invalid={error !== null}
        title={error ?? undefined}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setTouched(true);
          setError(null);
        }}
        onKeyDown={onKeyDown}
        onBlur={() => commit(false)}
        className={cn(
          "h-full w-full bg-transparent px-3 text-sm outline-none aria-invalid:bg-destructive/10 aria-invalid:ring-1 aria-invalid:ring-destructive aria-invalid:ring-inset",
          numeric && "text-right tabular-nums",
          nullable && kind ? "pr-20" : (nullable || kind) && "pr-12",
        )}
      />
      {error && (
        <span role="alert" className="sr-only">
          {error}
        </span>
      )}
      <div className="absolute top-1/2 right-1 flex -translate-y-1/2 items-center gap-0.5">
        {kind && (
          <>
            <input
              ref={picker}
              type={kind === "date" ? "date" : "datetime-local"}
              step={kind === "date" ? undefined : 1}
              tabIndex={-1}
              aria-hidden
              onChange={(event) => {
                setText(applyPickedDate(text, event.target.value, kind));
                setTouched(true);
                field.current?.focus();
              }}
              className="pointer-events-none absolute right-0 bottom-0 size-px opacity-0"
            />
            <button
              type="button"
              aria-label="Pick a date"
              title="Pick a date"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                if (!picker.current) return;
                picker.current.value = toPickerValue(text, kind);
                picker.current.showPicker?.();
              }}
              className={iconButton}
            >
              <CalendarIcon className="size-3.5" aria-hidden />
            </button>
          </>
        )}
        {nullable && (
          <button
            type="button"
            aria-label="Set to NULL"
            title="Set to NULL"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => finish(null, true)}
            className={iconButton}
          >
            NULL
          </button>
        )}
      </div>
    </>
  );
}
