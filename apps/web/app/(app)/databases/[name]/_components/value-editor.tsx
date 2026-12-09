"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { CopyValueButton } from "./copy-value-button";

type Props = { initial: string; copyable: string | null; code: boolean; ariaLabel: string; onApply: (value: string) => void; onCancel: () => void };

export function ValueEditor({ initial, copyable, code, ariaLabel, onApply, onCancel }: Props) {
  const [text, setText] = useState(initial);
  return (
    <div className="grid gap-2">
      <Textarea
        aria-label={ariaLabel}
        rows={8}
        value={text}
        onChange={(event) => setText(event.target.value)}
        className={cn("resize-none text-[13px]", code && "font-mono text-xs")}
      />
      <div className="flex items-center gap-1">
        {copyable !== null && <CopyValueButton value={copyable} />}
        <Button type="button" variant="ghost" size="toolbar" className="ml-auto" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="button" size="toolbar" onClick={() => (text === initial ? onCancel() : onApply(text))}>
          Apply
        </Button>
      </div>
    </div>
  );
}
