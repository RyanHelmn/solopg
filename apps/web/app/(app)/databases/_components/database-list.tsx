import type { Database } from "../types";
import { DatabaseListHeader } from "./database-list-header";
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
      {roots.length === 0 ? (
        <div className="rounded-lg border border-dashed bg-card px-6 py-12 text-center">
          <p className="font-medium">No databases yet</p>
          <p className="mt-1 text-sm text-muted-foreground">Create your first database to get its connection strings.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border bg-card">
          <DatabaseListHeader />
          <ul className="divide-y">
          {roots.map((root) => {
            const branches = registered.filter((d) => d.parent === root.name);
            return (
              <li key={root.name}>
                <DatabaseRow database={root} hasBranches={branches.length > 0} canExpose={canExpose} />
                {branches.length > 0 && (
                  <ul aria-label={`Branches of ${root.name}`}>
                    {branches.map((branch) => (
                      <li key={branch.name}>
                        <DatabaseRow database={branch} hasBranches={false} canExpose={canExpose} />
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
          </ul>
        </div>
      )}
      {unmanaged.length > 0 && <UnmanagedList databases={unmanaged} />}
    </div>
  );
}
