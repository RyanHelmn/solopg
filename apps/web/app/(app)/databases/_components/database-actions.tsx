"use client";

import { EllipsisIcon, GitBranchIcon, GlobeIcon, HistoryIcon, KeyRoundIcon, LockIcon, RefreshCwIcon, RotateCwIcon, Trash2Icon } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { ConnectionUrls, Database } from "../types";
import { ConnectionStrings } from "./connection-strings";
import { ConnectionStringsDialog } from "./connection-strings-dialog";
import { DeleteDatabaseDialog } from "./delete-database-dialog";
import { ExposeDialog } from "./expose-dialog";
import { NewBranchDialog } from "./new-branch-dialog";
import { RefreshBranchDialog } from "./refresh-branch-dialog";
import { RestoreDialog } from "./restore-dialog";
import { RotatePasswordDialog } from "./rotate-password-dialog";
import { UrlsDialog } from "./urls-dialog";

type Action = "urls" | "branch" | "expose" | "refresh" | "rotate" | "restore" | "delete";

type Props = { database: Database; hasBranches: boolean; canExpose: boolean };

export function DatabaseActions({ database, hasBranches, canExpose }: Props) {
  const [active, setActive] = useState<Action | null>(null);
  const [created, setCreated] = useState<(ConnectionUrls & { name: string; exposed: boolean }) | null>(null);
  const queued = useRef<Action | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const { name, parent, exposed } = database;
  const close = () => setActive(null);
  const exposeBlocked = !exposed && !canExpose;
  return (
    <div className="flex gap-2">
      <Button variant="outline" size="sm" aria-label={`Connection strings for ${name}`} onClick={() => setActive("urls")}>
        <KeyRoundIcon aria-hidden />
        Connection strings
      </Button>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button ref={trigger} variant="outline" size="sm" className="px-2" aria-label={`More actions for ${name}`}>
            <EllipsisIcon aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          onCloseAutoFocus={() => {
            if (queued.current) setActive(queued.current);
            queued.current = null;
          }}
        >
          {parent === null ? (
            <DropdownMenuItem onSelect={() => (queued.current = "branch")}>
              <GitBranchIcon aria-hidden />
              New branch
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem onSelect={() => (queued.current = "refresh")}>
              <RefreshCwIcon aria-hidden />
              Refresh from {parent}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            aria-disabled={exposeBlocked || undefined}
            onSelect={(event) => (exposeBlocked ? event.preventDefault() : (queued.current = "expose"))}
          >
            {exposed ? <LockIcon aria-hidden /> : <GlobeIcon aria-hidden />}
            <span className="grid">
              {exposed ? "Make private" : "Expose"}
              {exposeBlocked && <span className="text-xs">Set a public hostname in Settings first</span>}
            </span>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => (queued.current = "rotate")}>
            <RotateCwIcon aria-hidden />
            Rotate password
          </DropdownMenuItem>
          {parent === null && (
            <DropdownMenuItem onSelect={() => (queued.current = "restore")}>
              <HistoryIcon aria-hidden />
              Restore to a point in time
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            destructive
            aria-disabled={hasBranches || undefined}
            onSelect={(event) => (hasBranches ? event.preventDefault() : (queued.current = "delete"))}
          >
            <Trash2Icon aria-hidden />
            <span className="grid">
              Delete
              {hasBranches && <span className="text-xs">Delete its branches first</span>}
            </span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {active === "urls" && <ConnectionStringsDialog name={name} exposed={exposed} onClose={close} />}
      {active === "branch" && (
        <NewBranchDialog
          database={name}
          canExpose={canExpose}
          onClose={close}
          onCreated={(result) => {
            close();
            setCreated(result);
          }}
        />
      )}
      {created && (
        <UrlsDialog
          title={`${created.name} is ready`}
          description="Save these connection strings now. You can open them again later from the database list."
          onClose={() => setCreated(null)}
          returnFocusRef={trigger}
        >
          <ConnectionStrings urls={created} exposed={created.exposed} />
        </UrlsDialog>
      )}
      {active === "refresh" && parent !== null && <RefreshBranchDialog name={name} parent={parent} onClose={close} />}
      {active === "expose" && <ExposeDialog name={name} exposed={exposed} onClose={close} />}
      {active === "rotate" && <RotatePasswordDialog name={name} exposed={exposed} onClose={close} />}
      {active === "restore" && <RestoreDialog name={name} onClose={close} />}
      {active === "delete" && <DeleteDatabaseDialog name={name} onClose={close} />}
    </div>
  );
}
