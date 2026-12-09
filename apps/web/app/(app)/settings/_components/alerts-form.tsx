"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircleIcon } from "lucide-react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { useSaveAlerts, type Alerts, type AlertsUpdate } from "../_hooks/use-alerts";
import { alertsSchema, type AlertsValues } from "./alert-schema";
import { EmailGroup } from "./email-group";
import { TestAlert } from "./test-alert";
import { ThresholdsGroup } from "./thresholds-group";
import { WebhookGroup } from "./webhook-group";

function toValues(a: Alerts): AlertsValues {
  return {
    webhook: "",
    clearWebhook: false,
    smtpUrl: a.smtpUrl,
    smtpUser: a.smtpUser,
    smtpPassword: "",
    clearSmtpPassword: false,
    mailFrom: a.mailFrom,
    mailTo: a.mailTo,
    diskPercent: a.diskPercent,
    backupHours: a.backupHours,
    certDays: a.certDays,
  };
}

export function AlertsForm({ alerts }: { alerts: Alerts }) {
  const save = useSaveAlerts();
  const form = useForm<AlertsValues>({ resolver: zodResolver(alertsSchema), defaultValues: toValues(alerts) });
  const { handleSubmit, reset, formState } = form;

  return (
    <div className="grid gap-8">
      <form
        noValidate
        className="grid gap-8"
        onSubmit={handleSubmit((values) => {
          const { webhook, clearWebhook, smtpPassword, clearSmtpPassword, ...rest } = values;
          const body: AlertsUpdate = { ...rest };
          if (clearWebhook) body.webhook = "";
          else if (webhook) body.webhook = webhook;
          if (clearSmtpPassword) body.smtpPassword = "";
          else if (smtpPassword) body.smtpPassword = smtpPassword;
          save.mutate(body, { onSuccess: (data) => reset(toValues(data)) });
        })}
      >
        <WebhookGroup form={form} stored={alerts.webhook} />
        <EmailGroup form={form} stored={alerts.smtpPassword} />
        <ThresholdsGroup form={form} />
        <div className="flex flex-wrap items-center justify-end gap-4">
          <p aria-live="polite" className="text-sm whitespace-pre-wrap text-destructive">
            {save.error?.message}
          </p>
          <Button type="submit" disabled={save.isPending}>
            {save.isPending && <LoaderCircleIcon className="animate-spin" aria-hidden />}
            Save changes
          </Button>
        </div>
      </form>
      <TestAlert unsaved={formState.isDirty} />
    </div>
  );
}
