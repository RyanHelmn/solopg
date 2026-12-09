import { Skeleton } from "@/components/ui/skeleton";
import { RowsSkeleton } from "./rows-skeleton";

export function TablesSkeleton() {
  return (
    <div className="flex h-full min-h-0">
      <div className="grid w-64 shrink-0 content-start gap-3 border-r p-3">
        <Skeleton className="h-8" />
        {Array.from({ length: 8 }, (_, index) => (
          <Skeleton key={index} className="h-5" />
        ))}
      </div>
      <div className="min-w-0 flex-1">
        <RowsSkeleton />
      </div>
    </div>
  );
}
