import { PageHeader } from "@/components/page-header";
import { StatusView } from "./_components/status-view";

export default function StatusPage() {
  return (
    <>
      <PageHeader title="Status" description="What Solopg found when it last looked at this server." />
      <StatusView />
    </>
  );
}
