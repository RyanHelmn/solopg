"use client";

import { useSetExposed } from "../_hooks/use-set-exposed";
import { MutationDialog } from "./mutation-dialog";

export function ExposeDialog({ name, exposed, onClose }: { name: string; exposed: boolean; onClose: () => void }) {
  const setExposed = useSetExposed(name);
  return (
    <MutationDialog
      title={exposed ? `Make ${name} private` : `Expose ${name}`}
      description={
        exposed
          ? "This closes internet access. Only machines on the private network can connect."
          : "This makes the database reachable from the internet on the server's public hostname, protected by its password."
      }
      pending={setExposed.isPending}
      progress="Applying the new access rules. This can take a minute."
      error={setExposed.error}
      submitLabel={exposed ? "Make private" : "Expose"}
      onSubmit={(event) => {
        event.preventDefault();
        setExposed.mutate(!exposed, { onSuccess: onClose });
      }}
      onClose={onClose}
    />
  );
}
