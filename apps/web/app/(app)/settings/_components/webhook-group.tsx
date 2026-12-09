import type { UseFormReturn } from "react-hook-form";
import { AlertGroup } from "./alert-group";
import type { AlertsValues } from "./alert-schema";
import { SecretField } from "./secret-field";

export function WebhookGroup({ form, stored }: { form: UseFormReturn<AlertsValues>; stored: boolean }) {
  return (
    <AlertGroup title="Webhook">
      <SecretField
        form={form}
        name="webhook"
        clearName="clearWebhook"
        label="Webhook address"
        stored={stored}
        help="Solopg posts JSON with a text field, which Slack, Discord (add /slack to the address) and most chat tools accept."
      />
    </AlertGroup>
  );
}
