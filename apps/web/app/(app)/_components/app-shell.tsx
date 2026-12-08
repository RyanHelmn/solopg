import type { ReactNode } from "react";
import { BrandLogo } from "@/components/brand-logo";
import { NavLinks } from "./nav-links";
import { SignOutButton } from "./sign-out-button";
import { UpdateNotice } from "./update-notice";

export function AppShell({ email, children }: { email: string; children: ReactNode }) {
  return (
    <div className="min-h-screen md:grid md:grid-cols-[14rem_1fr]">
      <aside className="flex flex-col gap-6 border-b p-4 md:sticky md:top-0 md:h-screen md:border-r md:border-b-0 md:p-5">
        <BrandLogo className="px-3" />
        <NavLinks />
        <div className="grid gap-2 md:mt-auto">
          <UpdateNotice />
          <p className="truncate px-3 font-mono text-xs text-muted-foreground" title={email}>
            {email}
          </p>
          <SignOutButton />
        </div>
      </aside>
      <main className="mx-auto w-full max-w-4xl px-6 py-10 md:px-10">
        {children}
      </main>
    </div>
  );
}
