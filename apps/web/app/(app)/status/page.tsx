import { PageHeader } from "@/components/page-header";
import { StatusView } from "./_components/status-view";

export default function StatusPage() {
  return (
    <div className="mx-auto w-full max-w-4xl px-6 py-10 md:px-10">
      <PageHeader title="Status" description="What Solopg found when it last looked at this server." />
      <StatusView />
    </div>
  );
}
