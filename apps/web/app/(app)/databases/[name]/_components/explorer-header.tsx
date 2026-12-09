"use client";

import { ArrowLeftIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Database } from "../../types";
import { DatabaseSwitcher } from "./database-switcher";
import { ExplorerTabs, type ExplorerTab } from "./explorer-tabs";

export function ExplorerHeader({ current, databases }: { current: Database; databases: Database[] }) {
  const pathname = usePathname();
  const tab: ExplorerTab = pathname.endsWith("/sql") ? "sql" : pathname.endsWith("/overview") ? "overview" : "tables";
  return (
    <header className="flex h-11 shrink-0 items-center gap-2 border-b px-4">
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
      <ExplorerTabs name={current.name} active={tab} />
    </header>
  );
}
