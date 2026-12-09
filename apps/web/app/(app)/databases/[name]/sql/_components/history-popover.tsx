"use client";

import { HistoryIcon, TriangleAlertIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useHistory } from "../_hooks/use-history";
import { relativeTime } from "../_lib/time";

export function HistoryPopover({ name, onSelect }: { name: string; onSelect: (sql: string) => void }) {
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(0);
  const { entries, clear } = useHistory(name);
  return (
    <Popover open={open} onOpenChange={(next) => {
        if (next) setNow(Date.now());
        setOpen(next);
      }}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" size="sm">
          <HistoryIcon aria-hidden />
          History
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-96 p-0">
        {entries.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">Queries you run appear here.</p>
        ) : (
          <>
            <ul aria-label="Query history" className="max-h-80 overflow-y-auto py-1">
              {entries.map((entry) => (
                <li key={entry.sql}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(entry.sql);
                      setOpen(false);
                    }}
                    className="flex w-full items-center gap-3 px-3 py-1.5 text-left outline-none hover:bg-muted focus-visible:bg-muted"
                  >
                    <span className="min-w-0 flex-1 truncate font-mono text-xs">{entry.sql.split("\n")[0]}</span>
                    {entry.failed && (
                      <>
                        <TriangleAlertIcon className="size-3.5 shrink-0 text-destructive" aria-hidden />
                        <span className="sr-only">Failed</span>
                      </>
                    )}
                    <span className="shrink-0 text-xs text-muted-foreground">{relativeTime(entry.ranAt, now)}</span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="border-t p-1">
              <Button type="button" variant="ghost" size="sm" className="w-full justify-start text-muted-foreground" onClick={clear}>
                Clear history
              </Button>
            </div>
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}
