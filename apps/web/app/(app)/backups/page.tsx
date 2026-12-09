import { BackupsView } from "./_components/backups-view";

export default function BackupsPage() {
  return (
    <>
      <p className="mb-6 text-sm text-muted-foreground">Where your databases are backed up, and whether the backups are working.</p>
      <BackupsView section="overview" />
    </>
  );
}
