import { Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";

export function DeleteRowsButton({ count, disabled, onDelete }: { count: number; disabled: boolean; onDelete: () => void }) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="toolbar"
      disabled={disabled}
      onClick={onDelete}
      className="text-destructive hover:bg-destructive/10"
    >
      <Trash2Icon aria-hidden />
      Delete
      <span className="tabular-nums">{count}</span>
    </Button>
  );
}
