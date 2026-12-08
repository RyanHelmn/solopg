"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircleIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSignUp } from "../_hooks/use-sign-up";

const schema = z
  .object({
    name: z.string().min(1, "Enter your name."),
    email: z.string().email("Enter a valid email address."),
    password: z.string().min(8, "Use at least 8 characters."),
    confirm: z.string(),
    setupCode: z.string().trim().min(1, "Enter the setup code."),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "The passwords do not match." });

export function SignUpForm() {
  const router = useRouter();
  const signUp = useSignUp();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(schema) });

  const onSubmit = handleSubmit(({ name, email, password, setupCode }) =>
    signUp.mutate(
      { name, email, password, setupCode },
      {
        onSuccess: () => {
          router.push("/");
          router.refresh();
        },
      },
    ),
  );

  return (
    <form onSubmit={onSubmit} className="grid gap-5" noValidate>
      <div className="grid gap-2">
        <Label htmlFor="name">Name</Label>
        <Input
          id="name"
          autoComplete="name"
          aria-invalid={!!errors.name}
          aria-describedby={errors.name ? "name-error" : undefined}
          {...register("name")}
        />
        {errors.name && (
          <p id="name-error" className="text-sm text-destructive">
            {errors.name.message}
          </p>
        )}
      </div>
      <div className="grid gap-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          aria-invalid={!!errors.email}
          aria-describedby={errors.email ? "email-error" : undefined}
          {...register("email")}
        />
        {errors.email && (
          <p id="email-error" className="text-sm text-destructive">
            {errors.email.message}
          </p>
        )}
      </div>
      <div className="grid gap-2">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          type="password"
          autoComplete="new-password"
          aria-invalid={!!errors.password}
          aria-describedby={errors.password ? "password-hint password-error" : "password-hint"}
          {...register("password")}
        />
        <p id="password-hint" className="text-sm text-muted-foreground">
          At least 8 characters.
        </p>
        {errors.password && (
          <p id="password-error" className="text-sm text-destructive">
            {errors.password.message}
          </p>
        )}
      </div>
      <div className="grid gap-2">
        <Label htmlFor="confirm">Confirm password</Label>
        <Input
          id="confirm"
          type="password"
          autoComplete="new-password"
          aria-invalid={!!errors.confirm}
          aria-describedby={errors.confirm ? "confirm-error" : undefined}
          {...register("confirm")}
        />
        {errors.confirm && (
          <p id="confirm-error" className="text-sm text-destructive">
            {errors.confirm.message}
          </p>
        )}
      </div>
      <div className="grid gap-2">
        <Label htmlFor="setupCode">Setup code</Label>
        <Input
          id="setupCode"
          autoComplete="off"
          aria-invalid={!!errors.setupCode}
          aria-describedby={errors.setupCode ? "setupCode-hint setupCode-error" : "setupCode-hint"}
          {...register("setupCode")}
        />
        <p id="setupCode-hint" className="text-sm text-muted-foreground">
          Printed when Solopg was installed. Run <code className="font-mono">solopg setup-code</code> on the server to see it again.
        </p>
        {errors.setupCode && (
          <p id="setupCode-error" className="text-sm text-destructive">
            {errors.setupCode.message}
          </p>
        )}
      </div>
      <p aria-live="polite" className="min-h-5 text-sm text-destructive">
        {signUp.error?.message}
      </p>
      <Button type="submit" disabled={signUp.isPending || signUp.isSuccess}>
        {signUp.isPending && <LoaderCircleIcon className="animate-spin" aria-hidden />}
        Create account
      </Button>
    </form>
  );
}
