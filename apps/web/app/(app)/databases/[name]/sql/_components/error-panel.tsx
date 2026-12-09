import { TriangleAlertIcon } from "lucide-react";
import type { ErrorLocation } from "../_lib/types";

type Props = { message: string; detail?: string; hint?: string; location?: ErrorLocation | null };

export function ErrorPanel({ message, detail, hint, location }: Props) {
  return (
    <div className="m-4 flex items-start gap-3 rounded-lg border border-destructive/40 bg-card p-4">
      <TriangleAlertIcon className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
      <div className="grid min-w-0 gap-1.5 text-sm">
        <p className="font-medium whitespace-pre-wrap">{message}</p>
        {location && (
          <p className="text-xs text-muted-foreground">
            Line {location.line}, column {location.column}
          </p>
        )}
        {detail && <p className="whitespace-pre-wrap text-muted-foreground">{detail}</p>}
        {hint && <p className="whitespace-pre-wrap text-muted-foreground">Hint: {hint}</p>}
      </div>
    </div>
  );
}
