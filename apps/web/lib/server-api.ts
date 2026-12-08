import { cookies } from "next/headers";
import { getApiTarget } from "@/lib/conf";

async function serverFetch(path: string, cookie?: string): Promise<Response | null> {
  const target = await getApiTarget();
  if (!target) return null;
  try {
    return await fetch(`http://${target.host}:${target.port}${path}`, {
      headers: cookie ? { cookie } : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return null;
  }
}

export async function getAccountExists(): Promise<boolean | null> {
  const res = await serverFetch("/setup");
  if (!res?.ok) return null;
  const data = (await res.json()) as { accountExists: boolean };
  return data.accountExists;
}

export type SessionState =
  | { state: "unreachable" }
  | { state: "anonymous" }
  | { state: "signed-in"; email: string };

export async function getSession(): Promise<SessionState> {
  const res = await serverFetch("/api/auth/get-session", (await cookies()).toString());
  if (!res?.ok) return { state: "unreachable" };
  const data = (await res.json()) as { user?: { email: string } } | null;
  return data?.user ? { state: "signed-in", email: data.user.email } : { state: "anonymous" };
}
