import { Table2Icon } from "lucide-react";
import Link from "next/link";

export function EmptyTables({ name }: { name: string }) {
  return (
    <div className="grid h-full place-items-center p-6">
      <div className="grid max-w-sm justify-items-center gap-2 text-center">
        <Table2Icon className="size-8 text-muted-foreground" aria-hidden />
        <p className="font-medium">No tables yet</p>
        <p className="text-sm text-muted-foreground">
          This database has no tables yet. Create some in the{" "}
          <Link href={`/databases/${encodeURIComponent(name)}/sql`} className="font-medium text-primary underline-offset-4 hover:underline">
            SQL Editor
          </Link>{" "}
          tab.
        </p>
      </div>
    </div>
  );
}
