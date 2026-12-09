"use client";

import { HistoryIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useSaves } from "../_hooks/use-saves";
import { useUndoSave } from "../_hooks/use-undo-save";
import { SaveEntry } from "./save-entry";

type Props = { name: string; guard: (action: () => void) => void };

export function SavesPopover({ name, guard }: Props) {
  const [now, setNow] = useState(0);
  const entries = useSaves(name);
  const undo = useUndoSave(name);
  if (entries.length === 0) return null;
  return (
    <Popover onOpenChange={(open) => open && setNow(Date.now())}>
      <PopoverTrigger asChild>
        <Button type="button" variant="ghost" size="toolbar" aria-label="Changes" title="Changes">
          <HistoryIcon aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-96 p-0">
        <ul aria-label="Saved changes" className="max-h-80 overflow-y-auto py-1">
          {entries.map((entry) => (
            <SaveEntry
              key={entry.id}
              entry={entry}
              now={now}
              disabled={undo.pending}
              error={undo.failure?.id === entry.id ? undo.failure.message : null}
              onRun={() => guard(() => undo.run(entry))}
            />
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
