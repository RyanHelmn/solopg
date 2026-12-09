"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircleIcon } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { type Backup, utc } from "../../backups/_hooks/use-backups";
import { useStartRestore } from "../_hooks/use-restore";

const CUSTOM = "custom";
const TYPES = { full: "Full backup", diff: "Differential backup", incr: "Incremental backup" };
const OPTION =
  "flex cursor-pointer items-center gap-3 rounded-md border px-3 py-2.5 has-checked:border-primary has-checked:bg-accent has-focus-visible:ring-2 has-focus-visible:ring-ring";

const local = (seconds: number) => new Date(seconds * 1000).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
const inputValue = (seconds: number) => {
  const date = new Date(seconds * 1000);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 19);
};

const pickSchema = (from: number, name: string) =>
  z.object({ pick: z.string(), time: z.string(), into: z.enum(["copy", "replace"]), confirm: z.string() }).superRefine(({ pick, time, into, confirm }, context) => {
    if (into === "replace" && confirm !== name) context.addIssue({ code: "custom", path: ["confirm"], message: `Type ${name} to confirm.` });
    if (pick !== CUSTOM) return;
    const at = Date.parse(time) / 1000;
    if (!(at > from && at <= Date.now() / 1000)) {
      context.addIssue({ code: "custom", path: ["time"], message: "Pick a time after the oldest backup and not in the future." });
    }
  });

export function RestorePicker({ name, backups }: { name: string; backups: Backup[] }) {
  const start = useStartRestore(name);
  const [now] = useState(() => Date.now() / 1000);
  const from = backups[backups.length - 1].finished;
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(pickSchema(from, name)),
    defaultValues: { pick: backups[0].label, time: "", into: "copy" as const, confirm: "" },
  });
  const replace = watch("into") === "replace";
  const pick = watch("pick");
  const time = watch("time");
  const target = pick === CUSTOM ? Math.floor(Date.parse(time) / 1000) : (backups.find((backup) => backup.label === pick)?.finished ?? from) + 1;
  return (
    <form className="grid gap-4" noValidate onSubmit={handleSubmit(() => start.mutate({ time: utc(target), replace }))}>
      <fieldset className="grid gap-2" disabled={start.isPending}>
        <legend className="mb-2 font-medium">Restore from</legend>
        <div className="grid max-h-64 gap-2 overflow-auto">
          {backups.map((backup) => (
            <label key={backup.label} className={OPTION}>
              <input type="radio" value={backup.label} className="accent-primary outline-none" {...register("pick")} />
              <span className="flex-1 font-medium">{local(backup.finished)}</span>
              <span className="text-xs text-muted-foreground">{TYPES[backup.type]}</span>
            </label>
          ))}
          <label className={OPTION}>
            <input type="radio" value={CUSTOM} className="accent-primary outline-none" {...register("pick")} />
            <span className="flex-1 font-medium">Another time</span>
            <span className="text-xs text-muted-foreground">Any moment since {local(from)}</span>
          </label>
        </div>
        {pick === CUSTOM && (
          <div className="grid gap-2">
            <Input
              type="datetime-local"
              step={1}
              min={inputValue(from + 1)}
              max={inputValue(now)}
              className="w-fit"
              aria-label="Time"
              aria-invalid={!!errors.time}
              aria-describedby="restore-time-error"
              {...register("time")}
            />
            <p id="restore-time-error" className="text-destructive">
              {errors.time?.message}
            </p>
          </div>
        )}
      </fieldset>
      <fieldset className="grid gap-2" disabled={start.isPending}>
        <legend className="mb-2 font-medium">Put it in</legend>
        <label className={OPTION}>
          <input type="radio" value="copy" className="accent-primary outline-none" {...register("into")} />
          <span className="flex-1 font-medium">A new database, {name}_restored</span>
          <span className="text-xs text-muted-foreground">{name} is not changed</span>
        </label>
        <label className={OPTION}>
          <input type="radio" value="replace" className="accent-primary outline-none" {...register("into")} />
          <span className="flex-1 font-medium">{name} itself</span>
          <span className="text-xs text-muted-foreground">Replaces what is in it now</span>
        </label>
        {replace && (
          <div className="grid gap-2">
            <Label htmlFor="restore-confirm">Type {name} to confirm</Label>
            <Input id="restore-confirm" autoComplete="off" aria-invalid={!!errors.confirm} aria-describedby="restore-confirm-error" {...register("confirm")} />
            <p id="restore-confirm-error" className="text-destructive">
              {errors.confirm?.message}
            </p>
          </div>
        )}
      </fieldset>
      {!Number.isNaN(target) && (
        <p className="text-muted-foreground">
          {replace
            ? `${name} will be put back to how it was on ${local(target)}, your time (${utc(target)} UTC). Everything written to it since then is removed. Its user, password and connection strings stay the same, and anything connected to it is disconnected for a moment.`
            : `${name}_restored will hold ${name} as it was on ${local(target)}, your time (${utc(target)} UTC).`}
        </p>
      )}
      {start.error && (
        <pre className="rounded-md border border-destructive/40 bg-muted p-3 font-mono text-xs whitespace-pre-wrap text-destructive">{start.error.message}</pre>
      )}
      <Button type="submit" variant={replace ? "destructive" : "default"} className="w-fit" disabled={start.isPending}>
        {start.isPending && <LoaderCircleIcon className="animate-spin" aria-hidden />}
        {replace ? `Replace ${name}` : "Start restore"}
      </Button>
    </form>
  );
}
