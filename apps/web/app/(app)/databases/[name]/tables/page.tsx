import { TablesView } from "../_components/tables-view";

export default async function TablesPage({ params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  return <TablesView name={name} />;
}
