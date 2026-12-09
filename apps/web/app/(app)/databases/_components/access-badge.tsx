import { GlobeIcon, LockIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function AccessBadge({ exposed, className }: { exposed: boolean; className?: string }) {
  const Icon = exposed ? GlobeIcon : LockIcon;
  return (
    <span className={cn("items-center gap-1.5 text-xs", exposed ? "text-accent-foreground" : "text-muted-foreground", className)}>
      <Icon className="size-3" aria-hidden />
      {exposed ? "Exposed" : "Private"}
    </span>
  );
}
