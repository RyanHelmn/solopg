export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

type Options = { method?: string; body?: unknown };

export async function api<T>(path: string, { method = "GET", body }: Options = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Could not reach the dashboard server.");
  }
  if (!res.ok) {
    const data: unknown = await res.json().catch(() => null);
    const message = (data as { message?: unknown } | null)?.message;
    const text = Array.isArray(message) ? message.join("\n") : message;
    throw new ApiError(res.status, typeof text === "string" && text ? text : `Request failed (${res.status})`);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}
