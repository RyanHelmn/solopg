"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { CopyButton } from "../../databases/_components/copy-button";

export function PassphraseDialog({ passphrase, onClose }: { passphrase: string | null; onClose: () => void }) {
  const [saved, setSaved] = useState(false);
  return (
    <Dialog open>
      <DialogContent
        showClose={false}
        onInteractOutside={(event) => event.preventDefault()}
        onEscapeKeyDown={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>Your backup passphrase</DialogTitle>
          <DialogDescription>
            Backups in the bucket are encrypted. They cannot be restored without the passphrase.
            {passphrase !== null && " It is shown only this once."}
          </DialogDescription>
        </DialogHeader>
        {passphrase === null ? (
          <p className="text-sm">
            The passphrase was not sent to your browser because this connection is not encrypted. Run{" "}
            <code className="font-mono">solopg backup passphrase</code> on the server as root, and store the result
            somewhere that is not this server.
          </p>
        ) : (
          <>
            <div className="flex items-center gap-2">
              <code className="min-w-0 flex-1 rounded-md border bg-muted px-3 py-2 font-mono text-sm break-all">{passphrase}</code>
              <CopyButton value={passphrase} label="passphrase" />
            </div>
            <p className="text-sm">Store it somewhere that is not this server.</p>
          </>
        )}
        <div className="flex items-center gap-2">
          <Checkbox id="passphrase-saved" checked={saved} onCheckedChange={(checked) => setSaved(checked === true)} />
          <Label htmlFor="passphrase-saved">I have saved it</Label>
        </div>
        <DialogFooter>
          <Button type="button" disabled={!saved} onClick={onClose}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
