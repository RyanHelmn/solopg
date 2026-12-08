import { redirect } from "next/navigation";
import { ErrorState } from "@/components/error-state";
import { getAccountExists } from "@/lib/server-api";
import { AuthCard } from "../_components/auth-card";
import { SignInForm } from "../_components/sign-in-form";

export const dynamic = "force-dynamic";

export default async function SignInPage() {
  const accountExists = await getAccountExists();
  if (accountExists === false) redirect("/sign-up");
  if (accountExists === null) {
    return (
      <AuthCard title="Sign in" description="Solopg dashboard">
        <ErrorState title="Cannot reach the Solopg API" message="Check that the services are running on the server, then reload." />
      </AuthCard>
    );
  }
  return (
    <AuthCard title="Sign in" description="Sign in to manage the databases on this server.">
      <SignInForm />
    </AuthCard>
  );
}
