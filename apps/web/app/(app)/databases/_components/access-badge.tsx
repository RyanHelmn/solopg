import { GlobeIcon, LockIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export function AccessBadge({ exposed }: { exposed: boolean }) {
  return exposed ? (
    <Badge variant="accent">
      <GlobeIcon className="size-3" aria-hidden />
      Exposed
    </Badge>
  ) : (
    <Badge>
      <LockIcon className="size-3" aria-hidden />
      Private
    </Badge>
  );
}
