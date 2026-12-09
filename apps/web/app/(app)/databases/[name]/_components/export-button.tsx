import { DownloadIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ExportButton({ disabled, onExport }: { disabled: boolean; onExport: () => void }) {
  return (
    <Button type="button" variant="ghost" size="toolbar" disabled={disabled} onClick={onExport} aria-label="Export CSV" title="Export CSV (this page)">
      <DownloadIcon aria-hidden />
    </Button>
  );
}
