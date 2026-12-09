import { Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";

export function DeleteRowsButton({ count, onDelete }: { count: number; onDelete: () => void }) {
  return (
    <Button type="button" variant="ghost" size="toolbar" onClick={onDelete}>
      <Trash2Icon aria-hidden />
      Delete
      <span className="tabular-nums">{count}</span>
    </Button>
  );
}
