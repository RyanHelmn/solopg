"use client";

import { ArrowLeftIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Database } from "../../types";
import { AccessBadge } from "../../_components/access-badge";
import { DatabaseSwitcher } from "./database-switcher";
import { ExplorerTabs, type ExplorerTab } from "./explorer-tabs";

export function ExplorerHeader({ current, databases }: { current: Database; databases: Database[] }) {
  const tab: ExplorerTab = usePathname().endsWith("/sql") ? "sql" : "tables";
  return (
    <header className="flex h-12 shrink-0 items-center gap-3 border-b px-4">
      <Link
        href="/"
        className="flex items-center gap-1.5 rounded-md text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ArrowLeftIcon className="size-4" aria-hidden />
        Databases
      </Link>
      <span className="text-muted-foreground" aria-hidden>
        /
      </span>
      <DatabaseSwitcher current={current} databases={databases} tab={tab} />
      <AccessBadge exposed={current.exposed} />
      <ExplorerTabs name={current.name} active={tab} />
    </header>
  );
}
