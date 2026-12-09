import { useSyncExternalStore } from "react";
import { readSaves, subscribeSaves } from "../_lib/saves";

export function useSaves(name: string) {
  return useSyncExternalStore(
    subscribeSaves,
    () => readSaves(name),
    () => readSaves(name),
  );
}
