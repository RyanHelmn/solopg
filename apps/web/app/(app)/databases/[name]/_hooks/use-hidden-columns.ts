import { useState } from "react";

const NONE: string[] = [];

export function useHiddenColumns() {
  const [hidden, setHidden] = useState<Record<string, string[]>>({});
  return {
    hiddenFor: (table: string) => hidden[table] ?? NONE,
    toggle: (table: string, column: string) =>
      setHidden((current) => {
        const list = current[table] ?? [];
        return { ...current, [table]: list.includes(column) ? list.filter((name) => name !== column) : [...list, column] };
      }),
  };
}
