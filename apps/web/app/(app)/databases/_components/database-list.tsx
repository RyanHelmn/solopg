import Link from "next/link";
import type { Database } from "../types";
import { DatabaseRow } from "./database-row";
import { UnmanagedList } from "./unmanaged-list";

const SYSTEM = ["solopg", "meta", "postgres"];

export function DatabaseList({ databases, canExpose }: { databases: Database[]; canExpose: boolean }) {
  const registered = databases.filter((d) => d.registered);
  const names = new Set(registered.map((d) => d.name));
  const roots = registered.filter((d) => d.parent === null || !names.has(d.parent));
  const unmanaged = databases.filter((d) => !d.registered && !SYSTEM.includes(d.name));

  return (
    <div>
      {!canExpose && (
        <p className="mb-4 text-sm text-muted-foreground">
          To expose databases to the internet, set a public hostname in <Link className="underline" href="/settings">Settings</Link>.
        </p>
      )}
      {roots.length === 0 ? (
        <div className="rounded-lg border border-dashed bg-card px-6 py-12 text-center">
          <p className="font-medium">No databases yet</p>
          <p className="mt-1 text-sm text-muted-foreground">Create your first database to get its connection strings.</p>
        </div>
      ) : (
        <ul className="divide-y rounded-lg border bg-card">
          {roots.map((root) => {
            const branches = registered.filter((d) => d.parent === root.name);
            return (
              <li key={root.name}>
                <DatabaseRow database={root} hasBranches={branches.length > 0} canExpose={canExpose} />
                {branches.length > 0 && (
                  <ul aria-label={`Branches of ${root.name}`} className="ml-7 pb-1">
                    {branches.map((branch) => (
                      <li
                        key={branch.name}
                        className="relative pl-3 before:absolute before:top-7 before:left-0 before:h-px before:w-3 before:bg-input after:absolute after:top-0 after:left-0 after:h-full after:w-px after:bg-input last:after:h-7"
                      >
                        <DatabaseRow database={branch} hasBranches={false} canExpose={canExpose} />
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {unmanaged.length > 0 && <UnmanagedList databases={unmanaged} />}
    </div>
  );
}
