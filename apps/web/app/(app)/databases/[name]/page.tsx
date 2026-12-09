import { redirect } from "next/navigation";

export default async function ExplorerPage({ params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  redirect(`/databases/${encodeURIComponent(name)}/tables`);
}
