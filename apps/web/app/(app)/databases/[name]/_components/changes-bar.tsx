import { Button } from "@/components/ui/button";
import { MAX_CHANGES } from "../_lib/staged";

type Props = { count: number; saving: boolean; onDiscard: () => void; onSave: () => void };

export function ChangesBar({ count, saving, onDiscard, onSave }: Props) {
  const tooMany = count > MAX_CHANGES;
  return (
    <>
      <span className={tooMany ? "text-destructive" : undefined}>
        {tooMany ? `${count} changes: save at most ${MAX_CHANGES} at a time` : count === 1 ? "1 change" : `${count} changes`}
      </span>
      <Button type="button" variant="ghost" size="toolbar" disabled={saving} onClick={onDiscard}>
        Discard
      </Button>
      <Button type="button" size="toolbar" disabled={saving || tooMany} onClick={onSave}>
        {saving ? "Saving…" : "Save"}
      </Button>
    </>
  );
}
