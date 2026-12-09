import { SqlView } from "./_components/sql-view";

export default async function SqlEditorPage({ params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  return <SqlView name={name} />;
}
