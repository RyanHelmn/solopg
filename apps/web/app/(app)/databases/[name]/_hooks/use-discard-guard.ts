import { useState } from "react";

export function useDiscardGuard(dirty: boolean, discard: () => void) {
  const [pending, setPending] = useState<(() => void) | null>(null);
  return {
    asking: pending !== null,
    guard: (action: () => void) => (dirty ? setPending(() => action) : action()),
    confirm: () => {
      discard();
      pending?.();
      setPending(null);
    },
    cancel: () => setPending(null),
  };
}
