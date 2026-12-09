import type { Backup } from "../_hooks/use-backups";
import { CopyButton } from "../../databases/_components/copy-button";

const COMMAND = 'sudo solopg restore --time "YYYY-MM-DD HH:MM:SS"';

export function RestoreGuide({ backups }: { backups: Backup[] }) {
  const finished = backups.filter((backup) => backup.ok).map((backup) => backup.finished);
  const earliest = finished.length > 0 ? new Date(Math.min(...finished) * 1000).toISOString().slice(0, 19).replace("T", " ") : null;
  return (
    <section aria-labelledby="backup-restore">
      <h2 id="backup-restore" className="mb-3 text-sm font-medium text-muted-foreground">
        Restore
      </h2>
      <div className="grid gap-3 rounded-lg border bg-card px-5 py-4 text-sm">
        {earliest ? (
          <>
            <p>
              The server can be put back to any moment from just after <strong className="font-medium">{earliest} UTC</strong> until now.
            </p>
            <p>A restore cannot be started from this page. Sign in to the server over SSH and run this as root, with the time in UTC:</p>
            <div className="flex items-center gap-2">
              <code className="min-w-0 flex-1 rounded-md border bg-muted px-3 py-2 font-mono break-all">{COMMAND}</code>
              <CopyButton value={COMMAND} label="restore command" />
            </div>
            <ul className="grid list-disc gap-1 pl-5 text-muted-foreground">
              <li>Every database on the server goes back to that time, not just one.</li>
              <li>Everything written after that time is lost, including databases made and passwords changed since.</li>
              <li>PostgreSQL is stopped while it runs, so apps are disconnected, and you sign in here again afterwards.</li>
              <li>
                The data from before the restore is kept on the server in <code className="font-mono">/pg/data-backup</code> until you delete it, or until the next restore replaces it.
              </li>
            </ul>
          </>
        ) : (
          <p>There is nothing to restore from yet. A restore needs one successful backup.</p>
        )}
      </div>
    </section>
  );
}
