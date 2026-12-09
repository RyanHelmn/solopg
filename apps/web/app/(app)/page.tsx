import { PageHeader } from "@/components/page-header";
import { DatabasesView } from "./databases/_components/databases-view";
import { ImportButton } from "./databases/_components/import-button";
import { NewDatabaseButton } from "./databases/_components/new-database-button";

export default function DatabasesPage() {
  return (
    <div className="mx-auto w-full max-w-4xl px-6 py-10 md:px-10">
      <PageHeader title="Databases" description="Databases and branches on this server.">
        <ImportButton />
        <NewDatabaseButton />
      </PageHeader>
      <DatabasesView />
    </div>
  );
}
