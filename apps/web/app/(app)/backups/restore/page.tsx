import { BackupsView } from "../_components/backups-view";

export default function BackupRestorePage() {
  return (
    <>
      <p className="mb-6 text-sm text-muted-foreground">Get one database, or the whole server, back as it was at an earlier moment, from the backups.</p>
      <BackupsView section="restore" />
    </>
  );
}
