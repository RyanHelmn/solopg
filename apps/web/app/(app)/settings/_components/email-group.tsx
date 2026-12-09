import type { UseFormReturn } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { AlertField } from "./alert-field";
import { AlertGroup } from "./alert-group";
import type { AlertsValues } from "./alert-schema";
import { SecretField } from "./secret-field";

export function EmailGroup({ form, stored }: { form: UseFormReturn<AlertsValues>; stored: boolean }) {
  const { register, formState } = form;
  const { errors } = formState;
  return (
    <AlertGroup title="Email">
      <AlertField id="smtpUrl" label="SMTP server" help="For example smtps://smtp.example.com:465" error={errors.smtpUrl?.message}>
        <Input id="smtpUrl" autoComplete="off" aria-invalid={!!errors.smtpUrl} aria-describedby="smtpUrl-note" {...register("smtpUrl")} />
      </AlertField>
      <AlertField id="smtpUser" label="User" error={errors.smtpUser?.message}>
        <Input id="smtpUser" autoComplete="off" aria-invalid={!!errors.smtpUser} aria-describedby="smtpUser-note" {...register("smtpUser")} />
      </AlertField>
      <SecretField form={form} name="smtpPassword" clearName="clearSmtpPassword" label="Password" stored={stored} />
      <AlertField id="mailFrom" label="From address" error={errors.mailFrom?.message}>
        <Input id="mailFrom" autoComplete="off" aria-invalid={!!errors.mailFrom} aria-describedby="mailFrom-note" {...register("mailFrom")} />
      </AlertField>
      <AlertField id="mailTo" label="To address" error={errors.mailTo?.message}>
        <Input id="mailTo" autoComplete="off" aria-invalid={!!errors.mailTo} aria-describedby="mailTo-note" {...register("mailTo")} />
      </AlertField>
    </AlertGroup>
  );
}
