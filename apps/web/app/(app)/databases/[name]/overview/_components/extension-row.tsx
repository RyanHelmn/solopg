"use client";

import { Switch } from "@/components/ui/switch";
import { useToggleExtension } from "../_hooks/use-toggle-extension";
import type { Extension } from "../_lib/types";

export function ExtensionRow({ database, extension }: { database: string; extension: Extension }) {
  const { name, version, description, locked } = extension;
  const toggle = useToggleExtension(database, name);
  return (
    <li className="flex items-center gap-4 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">
          {name}
          {version && <span className="ml-2 font-mono text-xs font-normal text-muted-foreground">{version}</span>}
        </p>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      {locked && <span className="text-xs text-muted-foreground">Managed on the server</span>}
      <Switch
        aria-label={`Enable ${name}`}
        checked={version !== null}
        disabled={locked || toggle.isPending}
        onCheckedChange={(enabled) => toggle.mutate(enabled)}
      />
    </li>
  );
}
