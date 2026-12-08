import { TriangleAlertIcon } from "lucide-react";
import type { ReactNode } from "react";

export function ErrorState({ title, message, children }: { title: string; message: string; children?: ReactNode }) {
  return (
    <div role="alert" className="flex items-start gap-3 rounded-lg border bg-card p-5">
      <TriangleAlertIcon className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden />
      <div className="grid gap-1">
        <p className="font-medium">{title}</p>
        <p className="text-sm whitespace-pre-wrap text-muted-foreground">{message}</p>
        {children}
      </div>
    </div>
  );
}
