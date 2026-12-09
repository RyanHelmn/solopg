"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircleIcon } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { restoreFrom, useBackups, utc } from "../../backups/_hooks/use-backups";
import { useStartRestore } from "../_hooks/use-restore";

const timeSchema = (from: number | null) =>
  z.object({
    time: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/, "Pick a date and a time.")
      .refine(
        (value) => {
          const at = Date.parse(`${value}Z`) / 1000;
          return from !== null && at > from && at <= Date.now() / 1000;
        },
        { message: "Pick a time after the earliest one below and not in the future." },
      ),
  });

export function RestoreForm({ name }: { name: string }) {
  const backups = useBackups();
  const start = useStartRestore(name);
  const [now] = useState(() => Date.now() / 1000);
  const from = backups.data ? restoreFrom(backups.data.backups) : null;
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(timeSchema(from)), defaultValues: { time: "" } });
  if (backups.isPending) return <p className="text-muted-foreground">Loading…</p>;
  if (backups.error) return <p className="whitespace-pre-wrap text-destructive">{backups.error.message}</p>;
  if (from === null) return <p>There is nothing to restore from yet. A restore needs one successful backup.</p>;
  return (
    <form className="grid gap-4" noValidate onSubmit={handleSubmit(({ time }) => start.mutate(time.replace("T", " ")))}>
      <div className="grid gap-2">
        <Label htmlFor="restore-time">Time (UTC)</Label>
        <Input
          id="restore-time"
          type="datetime-local"
          step={1}
          min={utc(from).replace(" ", "T")}
          max={utc(now).replace(" ", "T")}
          className="w-fit"
          disabled={start.isPending}
          aria-invalid={!!errors.time}
          aria-describedby="restore-time-hint restore-time-error"
          {...register("time")}
        />
        <p id="restore-time-hint" className="text-muted-foreground">
          Any moment from just after {utc(from)} UTC until now. It is now {utc(now)} UTC.
        </p>
        <p id="restore-time-error" className="text-destructive">
          {errors.time?.message}
        </p>
      </div>
      {start.error && (
        <pre className="rounded-md border border-destructive/40 bg-muted p-3 font-mono text-xs whitespace-pre-wrap text-destructive">{start.error.message}</pre>
      )}
      <Button type="submit" className="w-fit" disabled={start.isPending}>
        {start.isPending && <LoaderCircleIcon className="animate-spin" aria-hidden />}
        Start restore
      </Button>
    </form>
  );
}
