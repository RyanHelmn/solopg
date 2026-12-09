"use client";

import { PlusIcon } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { ConnectionUrls } from "../types";
import { ImportButton } from "./import-button";
import { ConnectionStrings } from "./connection-strings";
import { NewDatabaseDialog } from "./new-database-dialog";
import { UrlsDialog } from "./urls-dialog";

export function NewDatabaseButton() {
  const [creating, setCreating] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const [created, setCreated] = useState<(ConnectionUrls & { name: string }) | null>(null);
  return (
    <>
      <ImportButton />
      <Button ref={button} onClick={() => setCreating(true)}>
        <PlusIcon aria-hidden />
        New database
      </Button>
      {creating && (
        <NewDatabaseDialog
          onClose={() => setCreating(false)}
          onCreated={(result) => {
            setCreating(false);
            setCreated(result);
          }}
        />
      )}
      {created && (
        <UrlsDialog
          title={`${created.name} is ready`}
          description="Save these connection strings now. You can open them again later from the database list."
          onClose={() => setCreated(null)}
          returnFocusRef={button}
        >
          <ConnectionStrings urls={created} />
        </UrlsDialog>
      )}
    </>
  );
}
