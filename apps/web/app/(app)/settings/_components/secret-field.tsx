import type { ReactNode } from "react";
import type { UseFormReturn } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AlertField } from "./alert-field";
import type { AlertsValues } from "./alert-schema";

type Props = {
  form: UseFormReturn<AlertsValues>;
  name: "webhook" | "smtpPassword";
  clearName: "clearWebhook" | "clearSmtpPassword";
  label: string;
  stored: boolean;
  help?: ReactNode;
};

export function SecretField({ form, name, clearName, label, stored, help }: Props) {
  const { register, setValue, watch, formState } = form;
  const clearing = watch(clearName);
  const note = clearing ? "It will be removed when you save." : help;
  return (
    <AlertField id={name} label={label} help={note} error={formState.errors[name]?.message}>
      <div className="flex gap-2">
        <Input
          id={name}
          type="password"
          autoComplete="off"
          disabled={clearing}
          placeholder={stored ? `Stored. Type a new ${name === "webhook" ? "address" : "password"} to replace it.` : undefined}
          aria-invalid={!!formState.errors[name]}
          aria-describedby={`${name}-note`}
          {...register(name)}
        />
        {stored && !clearing && (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setValue(name, "");
              setValue(clearName, true, { shouldDirty: true });
            }}
          >
            Remove
          </Button>
        )}
        {clearing && (
          <Button type="button" variant="outline" onClick={() => setValue(clearName, false, { shouldDirty: true })}>
            Undo
          </Button>
        )}
      </div>
    </AlertField>
  );
}
