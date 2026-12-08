import { PageHeader } from "@/components/page-header";
import { DatabasesView } from "./databases/_components/databases-view";
import { NewDatabaseButton } from "./databases/_components/new-database-button";

export default function DatabasesPage() {
  return (
    <>
      <PageHeader title="Databases" description="Databases and branches on this server.">
        <NewDatabaseButton />
      </PageHeader>
      <DatabasesView />
    </>
  );
}
