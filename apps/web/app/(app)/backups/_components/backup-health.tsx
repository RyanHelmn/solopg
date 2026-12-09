import type { Backup, Backups } from "../_hooks/use-backups";
import { describeSchedule } from "./backup-schedule";

const ROW = "grid gap-1 px-5 py-3 sm:grid-cols-[14rem_1fr] sm:gap-4";
const TYPES = { full: "Full", diff: "Differential", incr: "Incremental" };

function destination({ method, s3 }: Backups) {
  if (method === "local") return "This server's disk";
  if (method === "s3") return `${s3.bucket}/${s3.path} at ${s3.endpoint}`;
  return "A repository that was set up outside Solopg. The Storage tab is turned off.";
}

function formatSize(bytes: number) {
  const units = ["B", "KB", "MB", "GB", "TB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${unit === 0 ? value : value.toFixed(1)} ${units[unit]}`;
}

function Schedule({ lines }: { lines: string[] }) {
  if (lines.length === 0) return <>No schedule is set.</>;
  const text = describeSchedule(lines);
  if (text) return <>{text}</>;
  return (
    <span className="grid gap-1">
      {lines.map((line) => (
        <code key={line} className="font-mono">
          {line}
        </code>
      ))}
    </span>
  );
}

function RecentBackups({ backups, method }: { backups: Backup[]; method: Backups["method"] }) {
  if (backups.length === 0) return <p className="py-3 text-sm text-muted-foreground">No backups yet.</p>;
  return (
    <table className="w-full text-left text-sm">
      <thead className="text-muted-foreground">
        <tr>
          <th className="py-2 font-medium">When</th>
          <th className="py-2 font-medium">Type</th>
          <th className="py-2 font-medium">Size</th>
          <th className="py-2 font-medium">{method === "s3" ? "Size in the bucket" : "Size on disk"}</th>
          <th className="py-2 font-medium">Result</th>
        </tr>
      </thead>
      <tbody>
        {backups.slice(0, 10).map((backup) => (
          <tr key={backup.label} className="border-t">
            <td className="py-2">{new Date(backup.finished * 1000).toLocaleString()}</td>
            <td className="py-2">{TYPES[backup.type]}</td>
            <td className="py-2">{formatSize(backup.size)}</td>
            <td className="py-2">{formatSize(backup.repoSize)}</td>
            <td className={backup.ok ? "py-2" : "py-2 text-destructive"}>{backup.ok ? "OK" : "Failed"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function BackupHealth({ data }: { data: Backups }) {
  const { repository } = data;
  return (
    <section aria-labelledby="backup-health" className="grid gap-4">
      <h2 id="backup-health" className="text-sm font-medium text-muted-foreground">
        Health
      </h2>
      <div className="grid divide-y rounded-lg border bg-card">
        <div className={ROW}>
          <p className="text-sm font-medium">Backups go to</p>
          <p className="text-sm break-all">{destination(data)}</p>
        </div>
        <div className={ROW}>
          <p className="text-sm font-medium">Repository</p>
          <p className={repository.ok ? "text-sm" : "text-sm text-destructive"}>
            {repository.ok ? "OK" : repository.message}. Encrypted: {repository.encrypted ? "yes" : "no"}
          </p>
        </div>
        <div className={ROW}>
          <p className="text-sm font-medium">Schedule</p>
          <div className="text-sm">
            <Schedule lines={data.schedule} />
          </div>
        </div>
      </div>
      <div className="rounded-lg border bg-card px-5 py-2">
        <RecentBackups backups={data.backups} method={data.method} />
      </div>
    </section>
  );
}
