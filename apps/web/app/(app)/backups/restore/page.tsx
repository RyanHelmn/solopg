import { BackupsView } from "../_components/backups-view";

export default function BackupRestorePage() {
  return (
    <>
      <p className="mb-6 text-sm text-muted-foreground">Put the whole server back to an earlier moment, from the backups.</p>
      <BackupsView section="restore" />
    </>
  );
}
