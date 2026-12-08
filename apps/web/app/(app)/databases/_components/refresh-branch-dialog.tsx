"use client";

import { useRefreshBranch } from "../_hooks/use-refresh-branch";
import { TypeNameDialog } from "./type-name-dialog";

export function RefreshBranchDialog({ name, parent, onClose }: { name: string; parent: string; onClose: () => void }) {
  const refresh = useRefreshBranch(parent, name.slice(parent.length + 1));
  return (
    <TypeNameDialog
      name={name}
      title={`Refresh ${name} from ${parent}`}
      description={`This wipes ${name} and copies ${parent} into it again. Anything changed in the branch is lost. Copies can take several minutes for large databases.`}
      submitLabel="Wipe and refresh"
      pending={refresh.isPending}
      progress={`Copying ${parent} into ${name}. A large database can take several minutes.`}
      error={refresh.error}
      onConfirm={() => refresh.mutate(undefined, { onSuccess: onClose })}
      onClose={onClose}
    />
  );
}
