import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { DatabaseListHeader } from "./database-list-header";

const ROWS = [
  { branch: false, name: "w-28" },
  { branch: true, name: "w-20" },
  { branch: true, name: "w-24" },
  { branch: false, name: "w-36" },
  { branch: false, name: "w-24" },
];

export function DatabasesSkeleton() {
  return (
    <div role="status" aria-label="Loading databases" className="overflow-hidden rounded-lg border bg-card">
      <DatabaseListHeader />
      {ROWS.map(({ branch, name }, index) => (
        <div key={index} className={cn("flex h-13 items-center gap-4 pr-3", branch ? "pl-11" : "border-t pl-5 first:border-t-0")}>
          <Skeleton className="size-4 shrink-0" />
          <div className="flex-1">
            <Skeleton className={cn("h-4", name)} />
          </div>
          <div className="hidden w-24 sm:block">
            <Skeleton className="h-3 w-14" />
          </div>
          <div className="hidden w-24 md:block">
            <Skeleton className="h-3 w-20" />
          </div>
          <div className="flex w-16 justify-end">
            <Skeleton className="h-3 w-12" />
          </div>
          <div className="flex w-28 justify-end gap-1">
            <Skeleton className="h-8 w-20" />
            <Skeleton className="size-8" />
          </div>
        </div>
      ))}
    </div>
  );
}
