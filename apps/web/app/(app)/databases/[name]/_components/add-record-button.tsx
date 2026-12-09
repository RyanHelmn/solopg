import { PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

export function AddRecordButton({ onAdd }: { onAdd: () => void }) {
  return (
    <Button type="button" variant="ghost" size="toolbar" onClick={onAdd}>
      <PlusIcon aria-hidden />
      Add record
    </Button>
  );
}
