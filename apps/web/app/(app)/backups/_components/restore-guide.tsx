import { type Backup, restoreFrom, utc } from "../_hooks/use-backups";
import { CopyButton } from "../../databases/_components/copy-button";

const ONE = 'sudo solopg restore <database> --time "YYYY-MM-DD HH:MM:SS"';
const ALL = 'sudo solopg restore --all --time "YYYY-MM-DD HH:MM:SS"';

function Command({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <code className="min-w-0 flex-1 rounded-md border bg-muted px-3 py-2 font-mono break-all">{value}</code>
      <CopyButton value={value} label={label} />
    </div>
  );
}

export function RestoreGuide({ backups }: { backups: Backup[] }) {
  const from = restoreFrom(backups);
  if (from === null) {
    return <p className="rounded-lg border bg-card px-5 py-4 text-sm">There is nothing to restore from yet. A restore needs one successful backup.</p>;
  }
  return (
    <div className="grid gap-8 text-sm">
      <p>
        Backups cover the whole server, and either kind of restore can go to any moment from just after <strong className="font-medium">{utc(from)} UTC</strong> until now.
      </p>
      <section aria-labelledby="restore-one">
        <h2 id="restore-one" className="mb-3 text-sm font-medium text-muted-foreground">
          One database
        </h2>
        <div className="grid gap-3 rounded-lg border bg-card px-5 py-4">
          <p>
            On the Databases page, open a database&apos;s menu and choose <strong className="font-medium">Restore to a point in time</strong>. Or run this on the server, with the time in UTC:
          </p>
          <Command value={ONE} label="one-database restore command" />
          <ul className="grid list-disc gap-1 pl-5 text-muted-foreground">
            <li>The database as it was at that time is copied into a new database, named after it with _restored on the end, with its own user and password.</li>
            <li>The database itself, the other databases and the apps connected to them are not touched.</li>
            <li>Copy what you need out of the new database, or point your app at it, then delete it.</li>
          </ul>
        </div>
      </section>
      <section aria-labelledby="restore-all">
        <h2 id="restore-all" className="mb-3 text-sm font-medium text-muted-foreground">
          The whole server
        </h2>
        <div className="grid gap-3 rounded-lg border bg-card px-5 py-4">
          <p>This cannot be started from the dashboard. Sign in to the server over SSH and run this as root, with the time in UTC:</p>
          <Command value={ALL} label="whole-server restore command" />
          <ul className="grid list-disc gap-1 pl-5 text-muted-foreground">
            <li>Every database on the server goes back to that time, not just one.</li>
            <li>Everything written after that time is lost, including databases made and passwords changed since.</li>
            <li>PostgreSQL is stopped while it runs, so apps are disconnected, and you sign in here again afterwards.</li>
            <li>
              The data from before the restore is kept on the server in <code className="font-mono">/pg/data-backup</code> until you delete it, or until the next restore replaces it.
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
}
