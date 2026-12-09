import type { AlertCheck } from "../_hooks/use-alerts";

const LABELS = { disk: "Disk space", backup: "Last backup", certificate: "Certificates" };

export function AlertChecks({ checks }: { checks: AlertCheck[] }) {
  return (
    <section aria-labelledby="alerts-checks">
      <h2 id="alerts-checks" className="mb-3 text-sm font-medium text-muted-foreground">
        Current checks
      </h2>
      <ul className="grid divide-y rounded-lg border bg-card px-5">
        {checks.map(({ name, ok, detail }) => (
          <li key={name} className="grid gap-2 py-4 sm:grid-cols-[14rem_6rem_1fr] sm:gap-6">
            <p className="text-sm font-medium">{LABELS[name]}</p>
            <p className={ok ? "text-sm" : "text-sm font-medium text-destructive"}>{ok ? "OK" : "Problem"}</p>
            <p className="text-sm text-muted-foreground">{detail}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
