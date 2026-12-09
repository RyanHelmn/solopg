import { SettingsView } from "./_components/settings-view";

export default function SettingsPage() {
  return (
    <>
      <p className="mb-6 text-sm text-muted-foreground">
        How Solopg reaches PostgreSQL and where it listens. These were detected when Solopg was set up, so most never need changing.
      </p>
      <SettingsView />
    </>
  );
}
