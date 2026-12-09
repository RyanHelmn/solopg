import { ExtensionsSection } from "./extensions-section";
import { RotatePasswordButton } from "./rotate-password-button";
import { StatsSection } from "./stats-section";

export function OverviewView({ name }: { name: string }) {
  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto grid max-w-4xl gap-8 p-6">
        <StatsSection name={name} />
        <ExtensionsSection name={name} />
        <section aria-labelledby="password" className="grid gap-3">
          <h2 id="password" className="text-sm font-semibold">
            Password
          </h2>
          <p className="text-sm text-muted-foreground">Set a new password if the current one has leaked or someone who knew it has left.</p>
          <div>
            <RotatePasswordButton name={name} />
          </div>
        </section>
      </div>
    </div>
  );
}
