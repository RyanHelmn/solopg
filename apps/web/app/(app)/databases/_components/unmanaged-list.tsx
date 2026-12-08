import { ChevronRight } from "lucide-react";
import type { Database } from "../types";

export function UnmanagedList({ databases }: { databases: Database[] }) {
  return (
    <section aria-labelledby="unmanaged-heading" className="mt-10">
      <details className="group">
        <summary className="flex w-fit cursor-pointer items-center gap-2 rounded-sm text-sm text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring">
          <ChevronRight aria-hidden="true" className="size-4 transition-transform group-open:rotate-90" />
          <h2 id="unmanaged-heading" className="font-medium">
            Not managed by Solopg
          </h2>
          <span className="text-xs">({databases.length})</span>
        </summary>
        <p className="mt-2 mb-3 text-sm text-muted-foreground">
          These exist on the server but were not created here, so they cannot be branched, exposed or deleted from the dashboard.
        </p>
        <ul className="divide-y rounded-lg border bg-muted/50 text-muted-foreground">
          {databases.map(({ name, size }) => (
            <li key={name} className="grid gap-1 px-5 py-3">
              <div className="flex items-center gap-3">
                <span className="font-mono text-sm">{name}</span>
                <span className="text-xs">{size}</span>
              </div>
              <p className="text-xs">
                Run <code className="font-mono">solopg adopt {name}</code> on the server to manage it here.
              </p>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
