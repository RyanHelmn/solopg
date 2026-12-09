"use client";

import { LoaderCircleIcon, PlayIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HistoryPopover } from "./history-popover";

type Props = {
  name: string;
  running: boolean;
  canRun: boolean;
  hasSelection: boolean;
  onRun: () => void;
  onLoad: (sql: string) => void;
};

export function SqlToolbar({ name, running, canRun, hasSelection, onRun, onLoad }: Props) {
  return (
    <div className="flex items-center gap-2 border-b px-4 py-2">
      <Button type="button" size="sm" disabled={running || !canRun} onClick={onRun} aria-keyshortcuts="Control+Enter Meta+Enter">
        {running ? <LoaderCircleIcon className="animate-spin" aria-hidden /> : <PlayIcon aria-hidden />}
        {hasSelection ? "Run selection" : "Run"}
        <kbd aria-hidden className="font-sans text-xs opacity-70">
          ⌘/Ctrl ↵
        </kbd>
      </Button>
      <HistoryPopover name={name} onSelect={onLoad} />
      <p className="ml-auto truncate text-xs text-muted-foreground">
        Runs as this database&apos;s own user. Each run is one transaction and stops after 30 seconds.
      </p>
    </div>
  );
}
