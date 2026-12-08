import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { ErrorState } from "@/components/error-state";
import { getSession } from "@/lib/server-api";
import { AppShell } from "./_components/app-shell";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const session = await getSession();
  if (session.state === "anonymous") redirect("/sign-in");
  if (session.state === "unreachable") {
    return (
      <main className="mx-auto max-w-xl px-6 py-24">
        <ErrorState title="Cannot reach the Solopg API" message="Check that the services are running on the server, then reload." />
      </main>
    );
  }
  return <AppShell email={session.email}>{children}</AppShell>;
}
