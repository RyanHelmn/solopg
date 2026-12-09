import { BackupsView } from "../_components/backups-view";

export default function BackupStoragePage() {
  return (
    <>
      <p className="mb-6 text-sm text-muted-foreground">Keep the backups off this server, in S3-compatible storage such as Cloudflare R2. They are encrypted before they leave.</p>
      <BackupsView section="storage" />
    </>
  );
}
