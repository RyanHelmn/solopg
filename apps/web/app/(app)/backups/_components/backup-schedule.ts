const WEEKLY = ["00 01 * * 0 /pg/bin/pg-backup full", "00 01 * * 1-6 /pg/bin/pg-backup incr"];
const DAILY = ["00 01 * * * /pg/bin/pg-backup full"];

const same = (a: string[], b: string[]) => a.length === b.length && a.every((line, i) => line === b[i]);

export function describeSchedule(lines: string[]): string | null {
  if (same(lines, WEEKLY)) return "Full backup every Sunday at 01:00, incremental on the other days";
  if (same(lines, DAILY)) return "Full backup every day at 01:00";
  return null;
}
