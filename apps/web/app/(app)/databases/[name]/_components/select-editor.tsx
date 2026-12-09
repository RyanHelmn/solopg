"use client";

import { useEffect, useRef, type KeyboardEvent } from "react";
import type { Option } from "../_lib/column-types";
import type { Cell } from "../_lib/types";

type Props = {
  value: Cell;
  options: Option[];
  nullable: boolean;
  openOnMount: boolean;
  ariaLabel: string;
  onDone: (value: Cell | undefined, refocus: boolean, step?: 1 | -1) => void;
};

const NULL = "null";

export function SelectEditor({ value, options, nullable, openOnMount, ariaLabel, onDone }: Props) {
  const finished = useRef(false);
  const field = useRef<HTMLSelectElement>(null);
  const current = options.findIndex((option) => option.value === value);
  const known = current >= 0 || (value === null && nullable);
  const finish = (next: Cell | undefined, refocus: boolean, step?: 1 | -1) => {
    if (finished.current) return;
    finished.current = true;
    onDone(next, refocus, step);
  };
  useEffect(() => {
    if (!openOnMount) return;
    try {
      field.current?.showPicker?.();
    } catch {}
  }, [openOnMount]);
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") finish(undefined, true);
    else if (event.key === "Tab") finish(undefined, true, event.shiftKey ? -1 : 1);
    else return;
    event.preventDefault();
  };
  return (
    <select
      ref={field}
      autoFocus
      aria-label={ariaLabel}
      defaultValue={known ? (current >= 0 ? String(current) : NULL) : ""}
      onChange={(event) => finish(event.target.value === NULL ? null : options[Number(event.target.value)].value, true)}
      onKeyDown={onKeyDown}
      onBlur={() => finish(undefined, false)}
      className="h-full w-full bg-transparent px-2 text-sm outline-none"
    >
      {!known && <option value="" disabled hidden />}
      {options.map((option, index) => (
        <option key={option.value} value={index}>
          {option.label}
        </option>
      ))}
      {nullable && <option value={NULL}>NULL</option>}
    </select>
  );
}
