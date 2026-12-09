import { Skeleton } from "@/components/ui/skeleton";

export function OverviewSkeleton() {
  return (
    <div className="grid gap-3" aria-hidden>
      <Skeleton className="h-6 w-40" />
      <Skeleton className="h-24" />
    </div>
  );
}
