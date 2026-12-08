"use client";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CopyButton } from "../../databases/_components/copy-button";

export function TunnelDialog({ port, onClose }: { port: string; onClose: () => void }) {
  const command = `ssh -L ${port}:127.0.0.1:${port} root@<this-server>`;
  const url = `http://localhost:${port}`;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>The dashboard has moved to port {port}</DialogTitle>
          <DialogDescription>Your current SSH tunnel points at the old port, so this page will stop responding.</DialogDescription>
        </DialogHeader>
        <div className="flex items-center justify-between gap-3 rounded-md border bg-muted px-3 py-2">
          <code className="font-mono text-sm break-all">{command}</code>
          <CopyButton value={command} label="tunnel command" />
        </div>
        <p className="text-sm">
          Close your tunnel, run the command above on your own machine, then open{" "}
          <a href={url} className="font-mono underline">
            {url}
          </a>
          .
        </p>
      </DialogContent>
    </Dialog>
  );
}
