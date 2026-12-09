import type { ReactNode } from "react";
import { ExplorerFrame } from "./_components/explorer-frame";

export default async function ExplorerLayout({ children, params }: { children: ReactNode; params: Promise<{ name: string }> }) {
  const { name } = await params;
  return <ExplorerFrame name={name}>{children}</ExplorerFrame>;
}
