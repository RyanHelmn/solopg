"use client";

import { KeyRoundIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { RotatePasswordDialog } from "../../../_components/rotate-password-dialog";
import { useDatabases } from "../../../_hooks/use-databases";

export function RotatePasswordButton({ name }: { name: string }) {
  const [open, setOpen] = useState(false);
  const exposed = useDatabases().data?.find((database) => database.name === name)?.exposed ?? false;
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <KeyRoundIcon aria-hidden />
        Rotate password
      </Button>
      {open && <RotatePasswordDialog name={name} exposed={exposed} onClose={() => setOpen(false)} />}
    </>
  );
}
