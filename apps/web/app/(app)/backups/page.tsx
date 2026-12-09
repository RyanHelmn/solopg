import { PageHeader } from "@/components/page-header";
import { BackupsView } from "./_components/backups-view";

export default function BackupsPage() {
  return (
    <>
      <PageHeader title="Backups" description="Where your databases are backed up, and whether the backups are working." />
      <BackupsView />
    </>
  );
}
