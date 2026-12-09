import { OverviewView } from "./_components/overview-view";

export default async function OverviewPage({ params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  return <OverviewView name={name} />;
}
