import type { ReactNode } from "react";
import { PageHeader } from "@/components/page-header";
import { SubNav } from "@/components/sub-nav";

const links = [
  { href: "/backups", label: "Overview" },
  { href: "/backups/storage", label: "Storage" },
  { href: "/backups/restore", label: "Restore" },
];

export default function BackupsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-4xl px-6 py-10 md:px-10">
      <PageHeader title="Backups" />
      <SubNav label="Backups" links={links} />
      {children}
    </div>
  );
}
