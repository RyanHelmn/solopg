import type { ReactNode } from "react";

export function AlertGroup({ title, children }: { title: string; children: ReactNode }) {
  const id = `alerts-${title}`;
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="mb-3 text-sm font-medium text-muted-foreground">
        {title}
      </h2>
      <div className="grid divide-y rounded-lg border bg-card px-5">{children}</div>
    </section>
  );
}
