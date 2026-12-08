"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { ReactNode } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MutationDialog } from "./mutation-dialog";

type Props = {
  name: string;
  title: string;
  description: ReactNode;
  submitLabel: string;
  pending: boolean;
  progress: string;
  error: Error | null;
  onConfirm: () => void;
  onClose: () => void;
};

export function TypeNameDialog({ name, title, description, submitLabel, pending, progress, error, onConfirm, onClose }: Props) {
  const {
    register,
    handleSubmit,
    formState: { isValid },
  } = useForm({
    resolver: zodResolver(z.object({ confirm: z.literal(name) })),
    mode: "onChange",
    defaultValues: { confirm: "" },
  });
  return (
    <MutationDialog
      title={title}
      description={description}
      pending={pending}
      progress={progress}
      error={error}
      submitLabel={submitLabel}
      submitDisabled={!isValid}
      destructive
      onSubmit={handleSubmit(onConfirm)}
      onClose={onClose}
    >
      <div className="grid gap-2">
        <Label htmlFor="confirm-name">
          Type <span className="font-mono">{name}</span> to confirm
        </Label>
        <Input id="confirm-name" className="font-mono" autoComplete="off" disabled={pending} {...register("confirm")} />
      </div>
    </MutationDialog>
  );
}
