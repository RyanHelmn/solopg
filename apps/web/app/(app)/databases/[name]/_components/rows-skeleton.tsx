import { Skeleton } from "@/components/ui/skeleton";

export function RowsSkeleton() {
  return (
    <div role="status" aria-label="Loading rows" className="grid gap-px">
      <div className="h-11 border-b bg-muted" />
      {Array.from({ length: 14 }, (_, index) => (
        <div key={index} className="flex h-8 items-center gap-6 border-b px-4">
          <Skeleton className="h-3 w-8" />
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-3 w-48" />
          <Skeleton className="h-3 w-32" />
          <Skeleton className="h-3 w-20" />
        </div>
      ))}
    </div>
  );
}
