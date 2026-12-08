"use client";

import { LoaderCircleIcon } from "lucide-react";
import type { FormEvent, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type Props = {
  title: string;
  description: ReactNode;
  pending: boolean;
  progress: string;
  error: Error | null;
  submitLabel: string;
  submitDisabled?: boolean;
  destructive?: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
  children?: ReactNode;
};

export function MutationDialog({
  title,
  description,
  pending,
  progress,
  error,
  submitLabel,
  submitDisabled = false,
  destructive = false,
  onSubmit,
  onClose,
  children,
}: Props) {
  const lock = (event: Event) => {
    if (pending) event.preventDefault();
  };
  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <DialogContent showClose={!pending} onEscapeKeyDown={lock} onInteractOutside={lock}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription asChild>
            <div>{description}</div>
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-5"
          noValidate
          onSubmit={(event) => {
            if (pending) event.preventDefault();
            else onSubmit(event);
          }}
        >
          {children}
          <div aria-live="polite" className="grid gap-2 text-sm">
            {pending && <p className="text-muted-foreground">{progress} Keep this window open.</p>}
            {error && (
              <pre className="rounded-md border border-destructive/40 bg-muted p-3 font-mono text-xs whitespace-pre-wrap text-destructive">
                {error.message}
              </pre>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={pending} onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant={destructive ? "destructive" : "default"} disabled={pending || submitDisabled}>
              {pending && <LoaderCircleIcon className="animate-spin" aria-hidden />}
              {submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
