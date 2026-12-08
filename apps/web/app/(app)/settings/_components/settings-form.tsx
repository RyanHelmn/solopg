"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircleIcon, TriangleAlertIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useUpdateSettings } from "../_hooks/use-update-settings";
import { PublicHostStatus } from "./public-host-status";
import { settingsSchema } from "./setting-schema";
import { TunnelDialog } from "./tunnel-dialog";

type Field = { key: string; label: string; help: ReactNode; warning?: string; readOnly?: boolean; empty?: string; hostedHelp?: ReactNode };

const SECTIONS: { title: string; fields: Field[] }[] = [
  {
    title: "Server",
    fields: [
      {
        key: "CLUSTER",
        label: "Cluster name",
        help: "The Pigsty cluster Solopg manages. Change it only if the cluster was renamed in pigsty.yml.",
      },
      {
        key: "PRIVATE_HOST",
        label: "Private address",
        help: "The address your apps use on the private network. It goes into every private connection string.",
      },
      {
        key: "PUBLIC_HOST",
        label: "Public hostname",
        help: "The hostname that reaches this server from the internet, with a TLS certificate. A database can only be exposed once this is set. Leave it empty to keep everything private.",
      },
    ],
  },
  {
    title: "Dashboard",
    fields: [
      {
        key: "DASHBOARD_HOST",
        label: "Dashboard address",
        readOnly: true,
        empty: "Not set: the dashboard is reached through an SSH tunnel",
        help: (
          <>
            Where the dashboard is served: an IP address for plain HTTP, or a hostname for HTTPS. Change it on the server
            with{" "}
            <code className="font-mono">solopg config set DASHBOARD_HOST &lt;hostname or IP&gt;</code>, then run{" "}
            <code className="font-mono">solopg setup-dashboard</code>.
          </>
        ),
      },
      {
        key: "DASHBOARD_EMAIL",
        label: "Certificate email",
        readOnly: true,
        empty: "Not set",
        help: (
          <>
            Where Let&apos;s Encrypt sends expiry notices for the dashboard&apos;s certificate. Change it on the server
            with <code className="font-mono">solopg config set DASHBOARD_EMAIL &lt;email&gt;</code>, then run{" "}
            <code className="font-mono">solopg setup-dashboard</code>.
          </>
        ),
      },
    ],
  },
  {
    title: "Ports",
    fields: [
      {
        key: "PG_PORT",
        label: "PostgreSQL port",
        readOnly: true,
        help: (
          <>
            The port PostgreSQL listens on, used in direct connection strings. Solopg reads it from Pigsty and does not
            move it. If you change it in Pigsty, run <code className="font-mono">solopg config set PG_PORT</code> on the
            server so connection strings match.
          </>
        ),
      },
      {
        key: "POOLER_PORT",
        label: "Pooler port",
        readOnly: true,
        help: (
          <>
            The port the connection pooler (PgBouncer) listens on, used in pooled connection strings. Solopg reads it from
            Pigsty and does not move it. If you change it in Pigsty, run{" "}
            <code className="font-mono">solopg config set POOLER_PORT</code> on the server so connection strings match.
          </>
        ),
      },
      {
        key: "API_PORT",
        label: "API port",
        help: "The port the Solopg API listens on.",
        warning: "Saving restarts the Solopg API and dashboard. This page reconnects after a few seconds.",
      },
      {
        key: "WEB_PORT",
        label: "Dashboard port",
        help: "The port this dashboard listens on.",
        hostedHelp: (
          <>
            The port this dashboard listens on. Change it on the server, then run{" "}
            <code className="font-mono">solopg setup-dashboard</code>.
          </>
        ),
        warning:
          "Saving restarts the dashboard on the new port. Your SSH tunnel will need the new port; the command is shown after you save.",
      },
    ],
  },
];

export function SettingsForm({ config }: { config: Record<string, string> }) {
  const update = useUpdateSettings();
  const [movedTo, setMovedTo] = useState<string | null>(null);
  const hosted = !!config.DASHBOARD_HOST;
  const isReadOnly = ({ key, readOnly }: Field) => readOnly || (hosted && key === "WEB_PORT");
  const keys = SECTIONS.flatMap(({ fields }) => fields.filter((field) => !isReadOnly(field)).map(({ key }) => key)).filter(
    (key) => key in config,
  );
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, dirtyFields },
  } = useForm<Record<string, string>>({ resolver: zodResolver(settingsSchema(keys)), defaultValues: config });
  const changed = keys.filter((key) => dirtyFields[key]);
  const idle = changed.length === 0 || update.isPending;

  return (
    <form
      noValidate
      className="grid gap-8"
      onSubmit={handleSubmit((values) => {
        if (!idle)
          update.mutate(
            changed.map((key) => ({ key, value: values[key] })),
            {
              onSuccess: () => {
                reset(values);
                if (changed.includes("WEB_PORT")) setMovedTo(values.WEB_PORT);
              },
            },
          );
      })}
    >
      {SECTIONS.map(({ title, fields }) => (
        <section key={title} aria-labelledby={`settings-${title}`}>
          <h2 id={`settings-${title}`} className="mb-3 text-sm font-medium text-muted-foreground">
            {title}
          </h2>
          <div className="grid divide-y rounded-lg border bg-card px-5">
            {title === "Server" && (
              <div className="grid gap-2 py-5 sm:grid-cols-[14rem_1fr] sm:gap-6">
                <p className="text-sm font-medium">Pigsty directory</p>
                <div className="grid gap-2">
                  <p className="font-mono text-sm break-all">{config.PIGSTY_HOME}</p>
                  <p className="text-sm text-muted-foreground">
                    Where Pigsty is installed. Solopg edits pigsty.yml in this folder. It cannot be changed here: run{" "}
                    <code className="font-mono">solopg config set PIGSTY_HOME</code> on the server.
                  </p>
                </div>
              </div>
            )}
            {fields
              .filter(({ key }) => key in config)
              .map((field) => {
                const { key, label, help, warning, empty, hostedHelp } = field;
                return isReadOnly(field) ? (
                  <div key={key} className="grid gap-2 py-5 sm:grid-cols-[14rem_1fr] sm:gap-6">
                    <p className="text-sm font-medium">{label}</p>
                    <div className="grid gap-2">
                      <p className="font-mono text-sm break-all">{config[key] || empty}</p>
                      <p className="text-sm text-muted-foreground">{hosted && hostedHelp ? hostedHelp : help}</p>
                    </div>
                  </div>
                ) : (
                  <div key={key} className="grid gap-2 py-5 sm:grid-cols-[14rem_1fr] sm:gap-6">
                    <Label htmlFor={key} className="content-start">
                      {label}
                    </Label>
                    <div className="grid gap-2">
                      <Input
                        id={key}
                        className="font-mono"
                        autoComplete="off"
                        readOnly={update.isPending}
                        aria-invalid={!!errors[key]}
                        aria-describedby={`${key}-note`}
                        {...register(key)}
                      />
                      <div id={`${key}-note`} className="grid gap-1 text-sm">
                        {errors[key] && <p className="text-destructive">{errors[key].message}</p>}
                        <p className="text-muted-foreground">{help}</p>
                        {warning && (
                          <p className="flex gap-2">
                            <TriangleAlertIcon className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
                            {warning}
                          </p>
                        )}
                      </div>
                      {key === "PUBLIC_HOST" && config.PUBLIC_HOST && <PublicHostStatus />}
                    </div>
                  </div>
                );
              })}
          </div>
        </section>
      ))}
      <div className="flex flex-wrap items-center justify-end gap-4">
        <p aria-live="polite" className="text-sm whitespace-pre-wrap text-destructive">
          {update.error?.message}
        </p>
        <Button type="submit" aria-disabled={idle} className="aria-disabled:pointer-events-none aria-disabled:opacity-50">
          {update.isPending && <LoaderCircleIcon className="animate-spin" aria-hidden />}
          Save changes
        </Button>
      </div>
      {movedTo && <TunnelDialog port={movedTo} onClose={() => setMovedTo(null)} />}
    </form>
  );
}
