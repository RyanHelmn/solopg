import { PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

export function AddRecordButton({ disabled, onAdd }: { disabled: boolean; onAdd: () => void }) {
  return (
    <Button type="button" variant="ghost" size="toolbar" disabled={disabled} onClick={onAdd}>
      <PlusIcon aria-hidden />
      Add record
    </Button>
  );
}
