import type { ReactNode } from "react";
import { Label } from "@/components/ui/label";

export function AlertField({ id, label, help, error, children }: { id: string; label: string; help?: ReactNode; error?: string; children: ReactNode }) {
  return (
    <div className="grid gap-2 py-5 sm:grid-cols-[14rem_1fr] sm:gap-6">
      <Label htmlFor={id} className="content-start">
        {label}
      </Label>
      <div className="grid gap-2">
        {children}
        <div id={`${id}-note`} className="grid gap-1 text-sm">
          {error && <p className="text-destructive">{error}</p>}
          {help && <p className="text-muted-foreground">{help}</p>}
        </div>
      </div>
    </div>
  );
}
