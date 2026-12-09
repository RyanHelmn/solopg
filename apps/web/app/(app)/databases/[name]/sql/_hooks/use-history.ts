import { useMemo, useSyncExternalStore } from "react";
import { clearHistory, parseHistory, readHistoryRaw, subscribeHistory } from "../_lib/history";

export function useHistory(name: string) {
  const raw = useSyncExternalStore(
    subscribeHistory,
    () => readHistoryRaw(name),
    () => null,
  );
  const entries = useMemo(() => parseHistory(raw), [raw]);
  return { entries, clear: () => clearHistory(name) };
}
