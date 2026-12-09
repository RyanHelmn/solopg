"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";
import type { Cell } from "../_lib/types";

type Props = {
  initial: string;
  original: string;
  nullable: boolean;
  numeric: boolean;
  ariaLabel: string;
  onDone: (value: Cell | undefined, refocus: boolean) => void;
};

export function CellEditor({ initial, original, nullable, numeric, ariaLabel, onDone }: Props) {
  const [text, setText] = useState(initial);
  const finished = useRef(false);
  const finish = (value: Cell | undefined, refocus: boolean) => {
    if (finished.current) return;
    finished.current = true;
    onDone(value, refocus);
  };
  const commit = (refocus: boolean) => finish(text === original ? undefined : text, refocus);
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Enter") commit(true);
    else if (event.key === "Escape") finish(undefined, true);
    else return;
    event.preventDefault();
  };
  return (
    <>
      <input
        autoFocus
        aria-label={ariaLabel}
        autoComplete="off"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={onKeyDown}
        onBlur={() => commit(false)}
        className={cn("h-full w-full bg-transparent px-3 text-[13px] outline-none", numeric && "text-right tabular-nums", nullable && "pr-12")}
      />
      {nullable && (
        <button
          type="button"
          aria-label="Set to NULL"
          title="Set to NULL"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => finish(null, true)}
          className="absolute top-1/2 right-1 -translate-y-1/2 rounded px-1 text-[11px] leading-5 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          NULL
        </button>
      )}
    </>
  );
}
