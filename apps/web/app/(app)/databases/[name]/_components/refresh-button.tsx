import { RefreshCwIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

export function RefreshButton({ refreshing, onRefresh }: { refreshing: boolean; onRefresh: () => void }) {
  return (
    <Button type="button" variant="ghost" size="toolbar" onClick={onRefresh} aria-label="Refresh" title="Refresh">
      <RefreshCwIcon className={refreshing ? "animate-spin" : undefined} aria-hidden />
    </Button>
  );
}
