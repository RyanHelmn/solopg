import Link from "next/link";
import { cn } from "@/lib/utils";

export type ExplorerTab = "tables" | "sql" | "overview";

const TABS: { id: ExplorerTab; label: string }[] = [
  { id: "tables", label: "Tables" },
  { id: "sql", label: "SQL Editor" },
  { id: "overview", label: "Overview" },
];

export function ExplorerTabs({ name, active }: { name: string; active: ExplorerTab }) {
  return (
    <nav aria-label="Database sections" className="ml-4 flex h-full gap-1">
      {TABS.map(({ id, label }) => (
        <Link
          key={id}
          href={`/databases/${encodeURIComponent(name)}/${id}`}
          aria-current={active === id ? "page" : undefined}
          className={cn(
            "flex items-center border-b-2 px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
            active === id ? "border-primary font-medium" : "border-transparent text-muted-foreground hover:text-foreground",
          )}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
