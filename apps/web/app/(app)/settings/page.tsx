import { PageHeader } from "@/components/page-header";
import { SettingsView } from "./_components/settings-view";

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" description="How Solopg reaches PostgreSQL and where it listens. These were detected when Solopg was set up, so most never need changing." />
      <SettingsView />
    </>
  );
}
