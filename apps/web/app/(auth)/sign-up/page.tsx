import { redirect } from "next/navigation";
import { ErrorState } from "@/components/error-state";
import { getAccountExists } from "@/lib/server-api";
import { AuthCard } from "../_components/auth-card";
import { SignUpForm } from "../_components/sign-up-form";

export const dynamic = "force-dynamic";

export default async function SignUpPage() {
  const accountExists = await getAccountExists();
  if (accountExists) redirect("/sign-in");
  if (accountExists === null) {
    return (
      <AuthCard title="Create account" description="Solopg dashboard">
        <ErrorState title="Cannot reach the Solopg API" message="Check that the services are running on the server, then reload." />
      </AuthCard>
    );
  }
  return (
    <AuthCard title="Create account" description="This creates the only account for this server.">
      <SignUpForm />
    </AuthCard>
  );
}
