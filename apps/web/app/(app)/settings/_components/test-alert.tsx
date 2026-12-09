"use client";

import { LoaderCircleIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTestAlert } from "../_hooks/use-alerts";

export function TestAlert({ unsaved }: { unsaved: boolean }) {
  const test = useTestAlert();
  return (
    <div className="flex flex-wrap items-center gap-4">
      <Button type="button" variant="outline" disabled={unsaved || test.isPending} onClick={() => test.mutate()}>
        {test.isPending && <LoaderCircleIcon className="animate-spin" aria-hidden />}
        Send a test alert
      </Button>
      <p aria-live="polite" className={test.error ? "text-sm whitespace-pre-wrap text-destructive" : "text-sm text-muted-foreground"}>
        {unsaved ? "Save first" : test.error ? test.error.message : test.isSuccess ? "Test alert sent." : ""}
      </p>
    </div>
  );
}
