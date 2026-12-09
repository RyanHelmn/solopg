import type { UseFormReturn } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { AlertField } from "./alert-field";
import { AlertGroup } from "./alert-group";
import type { AlertsValues } from "./alert-schema";

export function ThresholdsGroup({ form }: { form: UseFormReturn<AlertsValues> }) {
  const { register, formState } = form;
  const { errors } = formState;
  return (
    <AlertGroup title="When to alert">
      <AlertField id="diskPercent" label="Disk used at or above (%)" help="50 to 99" error={errors.diskPercent?.message}>
        <Input id="diskPercent" type="number" step={1} aria-invalid={!!errors.diskPercent} aria-describedby="diskPercent-note" {...register("diskPercent", { valueAsNumber: true })} />
      </AlertField>
      <AlertField id="backupHours" label="No successful backup for (hours)" help="1 to 720" error={errors.backupHours?.message}>
        <Input id="backupHours" type="number" step={1} aria-invalid={!!errors.backupHours} aria-describedby="backupHours-note" {...register("backupHours", { valueAsNumber: true })} />
      </AlertField>
      <AlertField id="certDays" label="Certificate expires within (days)" help="1 to 90" error={errors.certDays?.message}>
        <Input id="certDays" type="number" step={1} aria-invalid={!!errors.certDays} aria-describedby="certDays-note" {...register("certDays", { valueAsNumber: true })} />
      </AlertField>
    </AlertGroup>
  );
}
