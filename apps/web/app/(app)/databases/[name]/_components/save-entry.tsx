import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { summarizeSave, type SaveEntry as Entry } from "../_lib/saves";
import { relativeTime } from "../sql/_lib/time";

type Props = { entry: Entry; now: number; disabled: boolean; error: string | null; onRun: () => void };

export function SaveEntry({ entry, now, disabled, error, onRun }: Props) {
  return (
    <li className="px-3 py-1.5">
      <div className={cn("flex items-center gap-3", entry.undone && "text-muted-foreground")}>
        <span className="min-w-0 flex-1 truncate text-sm" title={`${entry.schema}.${entry.table}`}>
          {entry.table}
          <span className="text-muted-foreground"> {summarizeSave(entry)}</span>
        </span>
        <span className="shrink-0 text-[13px] text-muted-foreground">{relativeTime(entry.at, now)}</span>
        <Button type="button" variant="ghost" size="toolbar" disabled={disabled} onClick={onRun}>
          {entry.undone ? "Redo" : "Undo"}
        </Button>
      </div>
      {error && <p className="pt-1 text-[13px] whitespace-pre-wrap text-destructive">{error}</p>}
    </li>
  );
}
