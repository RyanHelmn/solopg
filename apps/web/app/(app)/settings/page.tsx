import { PageHeader } from "@/components/page-header";
import { SettingsView } from "./_components/settings-view";

export default function SettingsPage() {
  return (
    <div className="mx-auto w-full max-w-4xl px-6 py-10 md:px-10">
      <PageHeader title="Settings" description="How Solopg reaches PostgreSQL and where it listens. These were detected when Solopg was set up, so most never need changing." />
      <SettingsView />
    </div>
  );
}
