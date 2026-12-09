import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, expect, it, vi } from "vitest";
import type { Extension, Stats } from "../_lib/types";
import { OverviewView } from "./overview-view";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
afterEach(() => vi.unstubAllGlobals());

const stats: Stats = {
  sizeBytes: 45_613_056,
  connections: 7,
  slowQueries: [
    { query: "SELECT *\nFROM orders", calls: 10, meanMs: 5, totalMs: 50 },
    { query: "UPDATE stock SET n = $1", calls: 900, meanMs: 1.5, totalMs: 1350 },
    { query: "SELECT 1", calls: 3, meanMs: 40, totalMs: 120 },
  ],
};

const extension = (name: string, extra: Partial<Extension> = {}): Extension => ({
  name,
  version: null,
  defaultVersion: "1.0",
  description: `${name} description`,
  locked: false,
  ...extra,
});

const extensions = [extension("pg_trgm"), extension("pgcrypto", { version: "1.3" }), extension("plpgsql", { version: "1.0", locked: true })];

function setup({ slow = stats, list = extensions, toggle = new Response(null, { status: 204 }) } = {}) {
  const fetchMock = vi.fn<typeof fetch>(async (input) => {
    const url = String(input);
    if (url.endsWith("/stats")) return new Response(JSON.stringify(slow));
    if (url.endsWith("/extensions")) return new Response(JSON.stringify(list));
    if (url.includes("/extensions/")) return toggle;
    return new Response(JSON.stringify([]));
  });
  vi.stubGlobal("fetch", fetchMock);
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <OverviewView name="shop" />
    </QueryClientProvider>,
  );
  return fetchMock;
}

it("shows the size, connections and slowest queries, sortable by the numeric columns", async () => {
  const user = userEvent.setup();
  setup();
  expect(await screen.findByText("43.5 MB")).toBeInTheDocument();
  expect(screen.getByText("Open connections").nextSibling).toHaveTextContent("7");
  const table = screen.getByRole("table");
  const firstQuery = () => within(table).getAllByRole("row")[1];
  expect(firstQuery()).toHaveTextContent("SELECT * FROM orders");

  await user.click(within(table).getByRole("button", { name: /Total \(ms\)/ }));
  expect(firstQuery()).toHaveTextContent("UPDATE stock");
  expect(within(table).getByRole("columnheader", { name: /Total \(ms\)/ })).toHaveAttribute("aria-sort", "descending");

  await user.click(within(table).getByRole("button", { name: /Total \(ms\)/ }));
  expect(firstQuery()).toHaveTextContent("SELECT * FROM orders");
});

it("says so when no queries are recorded", async () => {
  setup({ slow: { ...stats, slowQueries: [] } });
  expect(await screen.findByText("No queries recorded yet.")).toBeInTheDocument();
  expect(screen.queryByRole("table")).not.toBeInTheDocument();
});

it("shows why the statistics could not be loaded", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify({ message: "Could not reach the database." }), { status: 503 })),
  );
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <OverviewView name="shop" />
    </QueryClientProvider>,
  );
  expect(await screen.findByText("Could not load the statistics")).toBeInTheDocument();
  expect(screen.getAllByText("Could not reach the database.").length).toBeGreaterThan(0);
});

it("switches an extension on with PUT", async () => {
  const user = userEvent.setup();
  const fetchMock = setup();
  await user.click(await screen.findByRole("switch", { name: "Enable pg_trgm" }));
  await waitFor(() => expect(fetchMock).toHaveBeenCalledWith("/api/databases/shop/extensions/pg_trgm", expect.objectContaining({ method: "PUT" })));
  await waitFor(() => expect(toast.success).toHaveBeenCalledWith("pg_trgm is now on"));
});

it("switches an extension off with DELETE and shows the server's message when it fails", async () => {
  const user = userEvent.setup();
  const fetchMock = setup({ toggle: new Response(JSON.stringify({ message: "Other objects depend on pgcrypto." }), { status: 400 }) });
  await user.click(await screen.findByRole("switch", { name: "Enable pgcrypto" }));
  await waitFor(() => expect(fetchMock).toHaveBeenCalledWith("/api/databases/shop/extensions/pgcrypto", expect.objectContaining({ method: "DELETE" })));
  await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Other objects depend on pgcrypto."));
});

it("disables the switch of a locked extension", async () => {
  setup();
  expect(await screen.findByRole("switch", { name: "Enable plpgsql" })).toBeDisabled();
  expect(screen.getByText("Managed on the server")).toBeInTheDocument();
  expect(screen.getByRole("switch", { name: "Enable pg_trgm" })).toBeEnabled();
});

it("filters extensions by name", async () => {
  const user = userEvent.setup();
  setup();
  await screen.findByRole("switch", { name: "Enable pg_trgm" });
  await user.type(screen.getByRole("searchbox", { name: "Filter extensions" }), "crypto");
  expect(screen.getAllByRole("switch")).toHaveLength(1);
  await user.clear(screen.getByRole("searchbox", { name: "Filter extensions" }));
  await user.type(screen.getByRole("searchbox", { name: "Filter extensions" }), "zzz");
  expect(screen.getByText("No extensions match.")).toBeInTheDocument();
});
