"use client";

import { useRotatePassword } from "../_hooks/use-rotate-password";
import { ConnectionStrings } from "./connection-strings";
import { TypeNameDialog } from "./type-name-dialog";
import { UrlsDialog } from "./urls-dialog";

export function RotatePasswordDialog({ name, exposed, onClose }: { name: string; exposed: boolean; onClose: () => void }) {
  const rotate = useRotatePassword(name);
  if (rotate.data) {
    return (
      <UrlsDialog
        title={`New password for ${name}`}
        description="Save these connection strings now. The old password no longer works."
        onClose={onClose}
      >
        <ConnectionStrings urls={rotate.data} exposed={exposed} />
      </UrlsDialog>
    );
  }
  return (
    <TypeNameDialog
      name={name}
      title={`Rotate password for ${name}`}
      description={`This sets a new password for ${name}. The old password stops working immediately and open connections are closed, so every app using this database must be given the new connection string.`}
      submitLabel="Rotate password"
      pending={rotate.isPending}
      progress="Setting the new password."
      error={rotate.error}
      onConfirm={() => rotate.mutate()}
      onClose={onClose}
    />
  );
}
