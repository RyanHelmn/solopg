import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useSyncExternalStore } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Schema } from "../_lib/types";
import { TablesView } from "./tables-view";

const nav = vi.hoisted(() => {
  let search = "";
  const listeners = new Set<() => void>();
  return {
    reset: () => {
      search = "";
    },
    get: () => search,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    push: (url: string) => {
      search = url.split("?")[1] ?? "";
      listeners.forEach((listener) => listener());
    },
  };
});

vi.mock("next/navigation", () => ({
  usePathname: () => "/databases/shop/tables",
  useRouter: () => ({ push: nav.push, replace: nav.push }),
  useSearchParams: () => new URLSearchParams(useSyncExternalStore(nav.subscribe, nav.get)),
}));

const column = (name: string, type = "text") => ({ name, type, nullable: false, default: null, primaryKey: name === "id" });

const schema: Schema = {
  tables: [
    { schema: "public", name: "orders", kind: "table", estimatedRows: 12_400, columns: [column("id", "integer"), column("status")] },
    { schema: "public", name: "customers", kind: "table", estimatedRows: 40, columns: [column("id", "integer"), column("email")] },
    { schema: "public", name: "active_orders", kind: "view", estimatedRows: null, columns: [column("id", "integer")] },
  ],
};

function setup(rowsResponse: () => Response = () => new Response(JSON.stringify({ columns: [{ name: "id", type: "integer" }], rows: [["1"]], hasMore: false }))) {
  const fetchMock = vi.fn<typeof fetch>(async (input) =>
    String(input).includes("/explorer/schema") ? new Response(JSON.stringify(schema)) : rowsResponse(),
  );
  vi.stubGlobal("fetch", fetchMock);
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <TablesView name="shop" />
    </QueryClientProvider>,
  );
  const rowRequests = () =>
    fetchMock.mock.calls.map(([input]) => new URL(String(input), "http://x")).filter((url) => url.pathname.endsWith("/explorer/rows"));
  return { rowRequests };
}

beforeEach(() => {
  nav.reset();
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(800);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(400);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("selects the first table and requests its rows", async () => {
  const { rowRequests } = setup();
  await screen.findByRole("grid");
  const [request] = rowRequests();
  expect(request.searchParams.get("schema")).toBe("public");
  expect(request.searchParams.get("table")).toBe("orders");
  expect(request.searchParams.get("limit")).toBe("100");
  expect(request.searchParams.get("offset")).toBe("0");
  expect(screen.getByText("1 row")).toBeInTheDocument();
});

it("filters the table list by name", async () => {
  setup();
  const list = await screen.findByRole("navigation", { name: "Tables" });
  expect(within(list).getAllByRole("button")).toHaveLength(3);
  await userEvent.type(screen.getByRole("searchbox", { name: "Search tables" }), "cust");
  expect(within(list).getAllByRole("button")).toHaveLength(1);
  expect(within(list).getByText("customers")).toBeInTheDocument();
  await userEvent.clear(screen.getByRole("searchbox", { name: "Search tables" }));
  await userEvent.type(screen.getByRole("searchbox", { name: "Search tables" }), "nothing");
  expect(screen.getByText(/No tables match/)).toBeInTheDocument();
});

it("requests the rows of the table that was chosen", async () => {
  const { rowRequests } = setup();
  await screen.findByRole("grid");
  await userEvent.click(screen.getByRole("button", { name: /customers/ }));
  await waitFor(() => expect(rowRequests().at(-1)?.searchParams.get("table")).toBe("customers"));
  expect(screen.getByRole("button", { name: /customers/ })).toHaveAttribute("aria-current", "true");
});

it("adds a filter and requests the rows again", async () => {
  const { rowRequests } = setup();
  await screen.findByRole("grid");
  await userEvent.click(screen.getByRole("button", { name: "Add filter" }));
  await userEvent.selectOptions(screen.getByLabelText("Column"), "status");
  await userEvent.selectOptions(screen.getByLabelText("Operator"), "contains");
  await userEvent.type(screen.getByLabelText("Value"), "paid");
  await userEvent.click(screen.getByRole("button", { name: "Apply filter" }));
  await waitFor(() => expect(rowRequests().at(-1)?.searchParams.get("filters")).toBe(JSON.stringify([{ column: "status", op: "contains", value: "paid" }])));
  expect(screen.getByRole("button", { name: "Remove filter status contains paid" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Remove filter status contains paid" }));
  await waitFor(() => expect(rowRequests().at(-1)?.searchParams.has("filters")).toBe(false));
});

it("shows the message when the rows request fails", async () => {
  setup(() => new Response(JSON.stringify({ message: 'invalid input syntax for type integer: "abc"' }), { status: 400 }));
  expect(await screen.findByText('invalid input syntax for type integer: "abc"')).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Add filter" })).toBeInTheDocument();
});

it("shows the columns of the table in the columns view", async () => {
  setup();
  await screen.findByRole("grid");
  await userEvent.click(screen.getByRole("tab", { name: "Columns" }));
  const table = await screen.findByRole("table");
  expect(within(table).getByText("status")).toBeInTheDocument();
});
