import { toast } from "sonner";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useSyncExternalStore } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { clearSaves } from "../_lib/saves";
import type { RowsPage, Schema } from "../_lib/types";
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

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock("next/navigation", () => ({
  usePathname: () => "/databases/shop/tables",
  useRouter: () => ({ push: nav.push, replace: nav.push }),
  useSearchParams: () => new URLSearchParams(useSyncExternalStore(nav.subscribe, nav.get)),
}));

const column = (name: string, type = "text", primaryKey = name === "id", nullable = name !== "id") => ({
  name,
  type,
  nullable,
  default: null,
  primaryKey,
  generated: false,
  identity: null,
  enumValues: null,
  references: null,
});

const tables: Schema["tables"] = [
  { schema: "public", name: "orders", kind: "table", estimatedRows: 12_400, columns: [column("id", "integer"), column("status")] },
  { schema: "public", name: "customers", kind: "table", estimatedRows: 40, columns: [column("id", "integer"), column("email")] },
  { schema: "public", name: "active_orders", kind: "view", estimatedRows: null, columns: [column("id", "integer", false)] },
  { schema: "public", name: "events", kind: "table", estimatedRows: 3, columns: [column("id", "integer", false), column("kind")] },
];

const ordersPage: RowsPage = {
  columns: [
    { name: "id", type: "integer" },
    { name: "status", type: "text" },
  ],
  rows: [
    ["1", "new"],
    ["2", "paid"],
  ],
  hasMore: false,
};

const undoBody = (marker: string) => ({
  schema: "public",
  table: "orders",
  updates: [{ key: { id: "1" }, set: { status: marker } }],
  inserts: [],
  deletes: [],
});
const changesResponse = (undo: ReturnType<typeof undoBody>) =>
  new Response(JSON.stringify({ updated: 1, inserted: 0, deleted: 0, undo }));

type Options = {
  tables?: Schema["tables"];
  rows?: (url: URL) => Response | RowsPage | Promise<Response>;
  changes?: (call: number) => Response | Promise<Response>;
};

let changeCalls = 0;

function setup({ tables: schemaTables = tables, rows = () => ordersPage, changes }: Options = {}) {
  changeCalls = 0;
  const fetchMock = vi.fn<typeof fetch>(async (input) => {
    const url = String(input);
    if (url.includes("/explorer/schema")) return new Response(JSON.stringify({ tables: schemaTables }));
    if (url.includes("/explorer/changes")) {
      return changes?.(changeCalls++) ?? changesResponse(undoBody("undo-0"));
    }
    const result = await rows(new URL(url, "http://x"));
    return result instanceof Response ? result : new Response(JSON.stringify(result));
  });
  vi.stubGlobal("fetch", fetchMock);
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <TablesView name="shop" />
    </QueryClientProvider>,
  );
  const requests = (suffix: string) =>
    fetchMock.mock.calls.filter(([input]) => String(input).split("?")[0].endsWith(suffix));
  const rowRequests = () => requests("/explorer/rows").map(([input]) => new URL(String(input), "http://x"));
  const changeBodies = () => requests("/explorer/changes").map(([, init]) => JSON.parse(String(init?.body)));
  return { rowRequests, changeBodies, schemaRequests: () => requests("/explorer/schema") };
}

beforeEach(() => {
  nav.reset();
  clearSaves("shop");
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(800);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(400);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const bigPage = (count: number, hasMore: boolean): RowsPage => ({
  ...ordersPage,
  rows: Array.from({ length: count }, (_, index) => [String(index), "x"]),
  hasMore,
});

async function stageStatusEdit(text = "shipped") {
  await userEvent.dblClick(await screen.findByText("new"));
  const input = screen.getByRole("textbox", { name: "Edit status" });
  await userEvent.clear(input);
  await userEvent.type(input, `${text}{Enter}`);
}

it("selects the first table and requests its first page of 50", async () => {
  const { rowRequests } = setup();
  await screen.findByRole("grid");
  const [request] = rowRequests();
  expect(request.searchParams.get("schema")).toBe("public");
  expect(request.searchParams.get("table")).toBe("orders");
  expect(request.searchParams.get("limit")).toBe("50");
  expect(request.searchParams.get("offset")).toBe("0");
  expect(screen.getByText("1–2")).toBeInTheDocument();
  expect(screen.queryByRole("tab")).not.toBeInTheDocument();
});

it("filters the flat table list by name", async () => {
  setup();
  const list = await screen.findByRole("navigation", { name: "Tables" });
  expect(within(list).getAllByRole("button")).toHaveLength(4);
  expect(screen.queryByRole("heading", { level: 2 })).not.toBeInTheDocument();
  await userEvent.type(screen.getByRole("searchbox", { name: "Search tables" }), "cust");
  expect(within(list).getAllByRole("button")).toHaveLength(1);
  await userEvent.clear(screen.getByRole("searchbox", { name: "Search tables" }));
  await userEvent.type(screen.getByRole("searchbox", { name: "Search tables" }), "nothing");
  expect(screen.getByText(/No tables match/)).toBeInTheDocument();
});

it("hides the schema picker when there is one schema", async () => {
  setup();
  await screen.findByRole("grid");
  expect(screen.queryByRole("combobox", { name: "Schema" })).not.toBeInTheDocument();
});

it("lists the tables of one schema and switches schema from the picker", async () => {
  const withAudit = [...tables, { schema: "audit", name: "log", kind: "table" as const, estimatedRows: 5, columns: [column("id", "integer")] }];
  const { rowRequests } = setup({ tables: withAudit });
  await screen.findByRole("grid");
  const picker = screen.getByRole("combobox", { name: "Schema" });
  expect(picker).toHaveValue("public");
  const list = screen.getByRole("navigation", { name: "Tables" });
  expect(within(list).queryByText("log")).not.toBeInTheDocument();
  await userEvent.selectOptions(picker, "audit");
  await waitFor(() => expect(rowRequests().at(-1)?.searchParams.get("table")).toBe("log"));
  expect(rowRequests().at(-1)?.searchParams.get("schema")).toBe("audit");
  expect(screen.getByRole("combobox", { name: "Schema" })).toHaveValue("audit");
  expect(within(screen.getByRole("navigation", { name: "Tables" })).queryByText("orders")).not.toBeInTheDocument();
});

it("starts on the first schema when there is no public schema", async () => {
  const { rowRequests } = setup({ tables: tables.slice(0, 1).map((table) => ({ ...table, schema: "shop" })) });
  await screen.findByRole("grid");
  expect(rowRequests()[0].searchParams.get("schema")).toBe("shop");
});

it("requests the rows of the table that was chosen", async () => {
  const { rowRequests } = setup();
  await screen.findByRole("grid");
  await userEvent.click(screen.getByRole("button", { name: /customers/ }));
  await waitFor(() => expect(rowRequests().at(-1)?.searchParams.get("table")).toBe("customers"));
  expect(screen.getByRole("button", { name: /customers/ })).toHaveAttribute("aria-current", "true");
});

it("adds a filter from the Filters button and requests the rows again", async () => {
  const { rowRequests } = setup();
  await screen.findByRole("grid");
  await userEvent.click(screen.getByRole("button", { name: "Filters" }));
  await userEvent.selectOptions(screen.getByLabelText("Column"), "status");
  await userEvent.selectOptions(screen.getByLabelText("Operator"), "contains");
  await userEvent.type(screen.getByLabelText("Value"), "paid");
  await userEvent.click(screen.getByRole("button", { name: "Apply filter" }));
  await waitFor(() => expect(rowRequests().at(-1)?.searchParams.get("filters")).toBe(JSON.stringify([{ column: "status", op: "contains", value: "paid" }])));
  expect(screen.getByRole("button", { name: /^Filters\s*1$/ })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Remove filter status contains paid" }));
  await waitFor(() => expect(rowRequests().at(-1)?.searchParams.has("filters")).toBe(false));
});

it("shows the message when the rows request fails", async () => {
  setup({ rows: () => new Response(JSON.stringify({ message: 'invalid input syntax for type integer: "abc"' }), { status: 400 }) });
  expect(await screen.findByText('invalid input syntax for type integer: "abc"')).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Filters" })).toBeInTheDocument();
});

it("pages with next and previous, keeping offset in the URL", async () => {
  const { rowRequests } = setup({ rows: (url) => (url.searchParams.get("offset") === "0" ? bigPage(50, true) : bigPage(5, false)) });
  await screen.findByRole("grid");
  expect(await screen.findByText("1–50 of about 12.4k")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Previous page" })).toBeDisabled();
  await userEvent.click(screen.getByRole("button", { name: "Next page" }));
  await waitFor(() => expect(rowRequests().at(-1)?.searchParams.get("offset")).toBe("50"));
  expect(nav.get()).toContain("offset=50");
  expect(await screen.findByText("51–55")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Next page" })).toBeDisabled();
  await userEvent.click(screen.getByRole("button", { name: "Previous page" }));
  await waitFor(() => expect(rowRequests().at(-1)?.searchParams.get("offset")).toBe("0"));
  expect(nav.get()).not.toContain("offset");
});

it("keeps the previous page on screen while the next one loads", async () => {
  let release: (response: Response) => void = () => {};
  const { rowRequests } = setup({
    rows: (url) => (url.searchParams.get("offset") === "0" ? bigPage(50, true) : new Promise<Response>((resolve) => (release = resolve))),
  });
  await screen.findByText("1–50 of about 12.4k");
  await userEvent.click(screen.getByRole("button", { name: "Next page" }));
  await waitFor(() => expect(rowRequests()).toHaveLength(2));
  expect(screen.getByRole("grid")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Next page" })).toBeDisabled();
  release(new Response(JSON.stringify(bigPage(3, false))));
  expect(await screen.findByText("51–53")).toBeInTheDocument();
});

it("changes the page size and starts again from the first page", async () => {
  const { rowRequests } = setup({ rows: () => bigPage(50, true) });
  await screen.findByRole("grid");
  await userEvent.click(await screen.findByRole("button", { name: "Next page" }));
  await waitFor(() => expect(rowRequests().at(-1)?.searchParams.get("offset")).toBe("50"));
  await userEvent.selectOptions(screen.getByRole("combobox", { name: "Rows per page" }), "100");
  await waitFor(() => expect(rowRequests().at(-1)?.searchParams.get("limit")).toBe("100"));
  expect(rowRequests().at(-1)?.searchParams.get("offset")).toBe("0");
  expect(nav.get()).toContain("limit=100");
});

it("shows and hides columns from the Columns popover", async () => {
  const { rowRequests } = setup();
  await screen.findByRole("grid");
  await userEvent.click(screen.getByRole("button", { name: "Columns" }));
  await userEvent.click(screen.getByRole("checkbox", { name: "status" }));
  expect(screen.queryByRole("columnheader", { name: /status/ })).not.toBeInTheDocument();
  expect(screen.getByRole("columnheader", { name: /id/ })).toBeInTheDocument();
  expect(rowRequests()).toHaveLength(1);
  expect(nav.get()).not.toContain("status");
});

it("stages an edit, shows the change count and saves it in one request", async () => {
  const { rowRequests, changeBodies, schemaRequests } = setup();
  await stageStatusEdit();
  expect(await screen.findByText("shipped")).toBeInTheDocument();
  expect(screen.getByText("1 change")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Next page" })).not.toBeInTheDocument();
  expect(changeBodies()).toHaveLength(0);
  const rowsBefore = rowRequests().length;
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(screen.queryByText("1 change")).not.toBeInTheDocument());
  expect(changeBodies()).toEqual([
    { schema: "public", table: "orders", updates: [{ key: { id: "1" }, set: { status: "shipped" } }], inserts: [], deletes: [] },
  ]);
  expect(rowRequests().length).toBeGreaterThan(rowsBefore);
  expect(schemaRequests().length).toBe(2);
  expect(screen.getByRole("button", { name: "Next page" })).toBeInTheDocument();
  expect(toast.success).toHaveBeenCalledWith("Saved to orders: 1 edited");
});

it("sends the original key when a primary key cell is edited", async () => {
  const { changeBodies } = setup();
  await userEvent.dblClick(await screen.findByText("1"));
  const input = screen.getByRole("textbox", { name: "Edit id" });
  await userEvent.clear(input);
  await userEvent.type(input, "10{Enter}");
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(changeBodies()).toHaveLength(1));
  expect(changeBodies()[0].updates).toEqual([{ key: { id: "1" }, set: { id: "10" } }]);
});

it("discards staged changes", async () => {
  const { changeBodies } = setup();
  await stageStatusEdit();
  await userEvent.click(screen.getByRole("button", { name: "Discard" }));
  expect(screen.queryByText("1 change")).not.toBeInTheDocument();
  expect(screen.getByText("new")).toBeInTheDocument();
  expect(screen.queryByText("shipped")).not.toBeInTheDocument();
  expect(changeBodies()).toHaveLength(0);
});

it("adds a staged record at the top and omits untouched cells from the insert", async () => {
  const { changeBodies } = setup();
  await screen.findByRole("grid");
  await userEvent.click(screen.getByRole("button", { name: "Add record" }));
  expect(screen.getByText("1 change")).toBeInTheDocument();
  const defaults = screen.getAllByText("DEFAULT");
  expect(defaults).toHaveLength(2);
  await userEvent.dblClick(defaults[1]);
  await userEvent.type(screen.getByRole("textbox", { name: "Edit status" }), "paid{Enter}");
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(changeBodies()).toHaveLength(1));
  expect(changeBodies()[0]).toEqual({ schema: "public", table: "orders", updates: [], inserts: [{ status: "paid" }], deletes: [] });
});

it("stages ticked rows as deleted and deletes them on save", async () => {
  const { changeBodies } = setup();
  await screen.findByRole("grid");
  expect(screen.queryByRole("button", { name: /Delete/ })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("checkbox", { name: "Select row 1" }));
  await userEvent.click(screen.getByRole("button", { name: /Delete/ }));
  expect(screen.getByText("1 change")).toBeInTheDocument();
  expect(screen.getByText("new")).toBeInTheDocument();
  expect(screen.getByRole("checkbox", { name: "Select row 1" })).toBeDisabled();
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(changeBodies()).toHaveLength(1));
  expect(changeBodies()[0].deletes).toEqual([{ key: { id: "1" } }]);
});

it("ticks every row from the header checkbox", async () => {
  setup();
  await screen.findByRole("grid");
  await userEvent.click(screen.getByRole("checkbox", { name: "Select all rows" }));
  expect(screen.getByRole("checkbox", { name: "Select row 1" })).toBeChecked();
  expect(screen.getByRole("checkbox", { name: "Select row 2" })).toBeChecked();
  expect(screen.getByRole("button", { name: /Delete/ })).toHaveTextContent("2");
});

it("keeps every staged change and shows the server message when saving fails", async () => {
  setup({ changes: () => new Response(JSON.stringify({ message: 'duplicate key value violates unique constraint "orders_pkey"' }), { status: 400 }) });
  await stageStatusEdit();
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByText('duplicate key value violates unique constraint "orders_pkey"')).toBeInTheDocument();
  expect(screen.getByText("1 change")).toBeInTheDocument();
  expect(screen.getByText("shipped")).toBeInTheDocument();
  expect(toast.error).toHaveBeenCalledWith("Could not save changes");
});

it("asks before sorting away from staged changes and keeps them when told to keep editing", async () => {
  const { rowRequests } = setup();
  await stageStatusEdit();
  await userEvent.click(screen.getByRole("button", { name: /status/ }));
  const dialog = await screen.findByRole("dialog");
  expect(dialog).toHaveTextContent("Discard unsaved changes?");
  await userEvent.click(within(dialog).getByRole("button", { name: "Keep editing" }));
  expect(screen.getByText("1 change")).toBeInTheDocument();
  expect(rowRequests().every((request) => !request.searchParams.has("sort"))).toBe(true);
  await userEvent.click(screen.getByRole("button", { name: /status/ }));
  await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Discard" }));
  await waitFor(() => expect(rowRequests().at(-1)?.searchParams.get("sort")).toBe("status"));
  expect(screen.queryByText("1 change")).not.toBeInTheDocument();
});

it("asks before switching table or refreshing with staged changes", async () => {
  const { rowRequests } = setup();
  await stageStatusEdit();
  await userEvent.click(screen.getByRole("button", { name: /customers/ }));
  await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Discard" }));
  await waitFor(() => expect(rowRequests().at(-1)?.searchParams.get("table")).toBe("customers"));
  expect(screen.queryByText("1 change")).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: /^orders/ }));
  await waitFor(() => expect(rowRequests().at(-1)?.searchParams.get("table")).toBe("orders"));
  await userEvent.click(await screen.findByText("new"));
  await userEvent.dblClick(screen.getByText("new"));
  await userEvent.type(screen.getByRole("textbox", { name: "Edit status" }), "!{Enter}");
  const before = rowRequests().length;
  await userEvent.click(screen.getByRole("button", { name: "Refresh" }));
  expect(await screen.findByRole("dialog")).toBeInTheDocument();
  expect(rowRequests()).toHaveLength(before);
});

it("refuses to save more than 500 changes", async () => {
  const { changeBodies } = setup({ rows: () => bigPage(50, false) });
  await screen.findByRole("grid");
  await userEvent.click(screen.getByRole("checkbox", { name: "Select all rows" }));
  await userEvent.click(screen.getByRole("button", { name: /Delete/ }));
  for (let i = 0; i < 451; i++) await userEvent.click(screen.getByRole("button", { name: "Add record" }));
  expect(screen.getByText(/save at most 500 at a time/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  expect(changeBodies()).toHaveLength(0);
}, 30_000);

it("is read-only for a view", async () => {
  setup();
  await screen.findByRole("grid");
  await userEvent.click(screen.getByRole("button", { name: /active_orders/ }));
  expect(await screen.findByText("Read-only: this is a view")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Add record" })).not.toBeInTheDocument();
  expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  await userEvent.dblClick(screen.getByText("1"));
  expect(screen.queryByRole("textbox", { name: /Edit/ })).not.toBeInTheDocument();
});

it("is read-only for a table without a primary key", async () => {
  setup({ rows: () => ({ columns: [{ name: "id", type: "integer" }, { name: "kind", type: "text" }], rows: [["1", "click"]], hasMore: false }) });
  await screen.findByRole("grid");
  await userEvent.click(screen.getByRole("button", { name: /events/ }));
  expect(await screen.findByText("Read-only: this table has no primary key")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Add record" })).not.toBeInTheDocument();
  expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
});

async function saveEdit() {
  await stageStatusEdit();
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(screen.queryByText("1 change")).not.toBeInTheDocument());
}

it("records a save and shows the Changes button only afterwards", async () => {
  setup();
  await screen.findByRole("grid");
  expect(screen.queryByRole("button", { name: "Changes" })).not.toBeInTheDocument();
  await saveEdit();
  await userEvent.click(await screen.findByRole("button", { name: "Changes" }));
  const list = await screen.findByRole("list", { name: "Saved changes" });
  expect(within(list).getByText("orders")).toBeInTheDocument();
  expect(within(list).getByText("1 edited")).toBeInTheDocument();
  expect(within(list).getByText("just now")).toBeInTheDocument();
  expect(within(list).getByRole("button", { name: "Undo" })).toBeInTheDocument();
});

it("keeps the history when the table changes", async () => {
  const { rowRequests } = setup();
  await screen.findByRole("grid");
  await saveEdit();
  await userEvent.click(screen.getByRole("button", { name: /customers/ }));
  await waitFor(() => expect(rowRequests().at(-1)?.searchParams.get("table")).toBe("customers"));
  await userEvent.click(await screen.findByRole("button", { name: "Changes" }));
  expect(within(await screen.findByRole("list", { name: "Saved changes" })).getByText("orders")).toBeInTheDocument();
});

it("undoes with the stored body, refetches and offers Redo, which posts the body the undo returned", async () => {
  const { changeBodies, rowRequests, schemaRequests } = setup({
    changes: (call) => changesResponse(undoBody(`undo-${call}`)),
  });
  await screen.findByRole("grid");
  await saveEdit();
  await userEvent.click(screen.getByRole("button", { name: "Changes" }));
  const rowsBefore = rowRequests().length;
  await userEvent.click(within(await screen.findByRole("list", { name: "Saved changes" })).getByRole("button", { name: "Undo" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "Redo" })).toBeInTheDocument());
  expect(changeBodies()[1]).toEqual(undoBody("undo-0"));
  expect(toast.success).toHaveBeenCalledWith("Undid save to orders");
  expect(rowRequests().length).toBeGreaterThan(rowsBefore);
  expect(schemaRequests()).toHaveLength(3);
  expect(screen.queryByRole("button", { name: "Undo" })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Redo" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "Undo" })).toBeInTheDocument());
  expect(changeBodies()[2]).toEqual(undoBody("undo-1"));
  expect(toast.success).toHaveBeenCalledWith("Redid save to orders");
  expect(screen.queryByRole("button", { name: "Redo" })).not.toBeInTheDocument();
});

it("shows the server message under the entry when an undo fails and leaves the entry as it was", async () => {
  const { changeBodies } = setup({
    changes: (call) =>
      call === 0
        ? changesResponse(undoBody("undo-0"))
        : new Response(JSON.stringify({ message: "A row you changed no longer exists (key id=2). Nothing was saved." }), { status: 400 }),
  });
  await screen.findByRole("grid");
  await saveEdit();
  await userEvent.click(screen.getByRole("button", { name: "Changes" }));
  await userEvent.click(within(await screen.findByRole("list", { name: "Saved changes" })).getByRole("button", { name: "Undo" }));
  const message = await screen.findByText(/no longer exists/);
  expect(message).toHaveClass("text-destructive");
  expect(screen.getByRole("button", { name: "Undo" })).toBeEnabled();
  expect(screen.queryByRole("button", { name: "Redo" })).not.toBeInTheDocument();
  expect(changeBodies()).toHaveLength(2);
});

it("asks before undoing while changes are staged", async () => {
  const { changeBodies } = setup();
  await screen.findByRole("grid");
  await saveEdit();
  await stageStatusEdit("again");
  await userEvent.click(screen.getByRole("button", { name: "Changes" }));
  await userEvent.click(within(await screen.findByRole("list", { name: "Saved changes" })).getByRole("button", { name: "Undo" }));
  const dialog = await screen.findByRole("dialog");
  expect(changeBodies()).toHaveLength(1);
  await userEvent.click(within(dialog).getByRole("button", { name: "Discard" }));
  await waitFor(() => expect(changeBodies()).toHaveLength(2));
});

it("never writes the history to browser storage", async () => {
  const local = vi.spyOn(Storage.prototype, "setItem");
  setup();
  await screen.findByRole("grid");
  await saveEdit();
  await userEvent.click(screen.getByRole("button", { name: "Changes" }));
  await userEvent.click(within(await screen.findByRole("list", { name: "Saved changes" })).getByRole("button", { name: "Undo" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "Redo" })).toBeInTheDocument());
  expect(local).not.toHaveBeenCalled();
  expect(localStorage.length).toBe(0);
  expect(sessionStorage.length).toBe(0);
  expect(nav.get()).not.toContain("undo");
});

it("drops staged changes when only the offset changes outside the guard, and does not bring them back", async () => {
  setup();
  await stageStatusEdit();
  expect(screen.getByText("1 change")).toBeInTheDocument();
  act(() => nav.push("/databases/shop/tables?table=public.orders&offset=50"));
  await waitFor(() => expect(screen.queryByText("1 change")).not.toBeInTheDocument());
  expect(screen.queryByRole("button", { name: "Save" })).not.toBeInTheDocument();
  expect(screen.queryByText("shipped")).not.toBeInTheDocument();
  act(() => nav.push("/databases/shop/tables?table=public.orders"));
  await screen.findByText("new");
  expect(screen.queryByText("1 change")).not.toBeInTheDocument();
  expect(screen.queryByText("shipped")).not.toBeInTheDocument();
});

it("keeps a staged edit on the same row when a refetch returns the rows in another order", async () => {
  let calls = 0;
  const { changeBodies } = setup({
    rows: () => {
      calls++;
      return calls === 1 ? ordersPage : { ...ordersPage, rows: [ordersPage.rows[1], ordersPage.rows[0]] };
    },
  });
  await stageStatusEdit();
  act(() => {
    window.dispatchEvent(new Event("offline"));
    window.dispatchEvent(new Event("online"));
  });
  await waitFor(() => expect(calls).toBeGreaterThan(1));
  await waitFor(() => {
    const rows = screen.getAllByRole("row").slice(1);
    expect(within(rows[0]).getByText("2")).toBeInTheDocument();
  });
  const edited = screen.getByText("shipped").closest('[role="row"]') as HTMLElement;
  expect(within(edited).getByText("1")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(changeBodies()).toHaveLength(1));
  expect(changeBodies()[0].updates).toEqual([{ key: { id: "1" }, set: { status: "shipped" } }]);
});

it("cannot edit or tick rows on a placeholder page while the next page loads", async () => {
  let release: (response: Response) => void = () => {};
  const { rowRequests } = setup({
    rows: (url) => (url.searchParams.get("offset") === "0" ? bigPage(50, true) : new Promise<Response>((resolve) => (release = resolve))),
  });
  await screen.findByText("1–50 of about 12.4k");
  await userEvent.click(screen.getByRole("button", { name: "Next page" }));
  await waitFor(() => expect(rowRequests()).toHaveLength(2));
  expect(screen.getAllByRole("checkbox").every((box) => box.hasAttribute("disabled"))).toBe(true);
  expect(screen.getByRole("button", { name: "Add record" })).toBeDisabled();
  await userEvent.dblClick(screen.getAllByText("x")[0]);
  expect(screen.queryByRole("textbox", { name: /Edit/ })).not.toBeInTheDocument();
  release(new Response(JSON.stringify(bigPage(3, false))));
  await screen.findByText("51–53");
  expect(screen.getAllByRole("checkbox").length).toBeGreaterThan(0);
});

it("cannot edit while a save is in flight", async () => {
  let release: (response: Response) => void = () => {};
  setup({ changes: () => new Promise<Response>((resolve) => (release = resolve)) });
  await stageStatusEdit();
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  await screen.findByRole("button", { name: "Saving…" });
  await userEvent.dblClick(screen.getByText("paid"));
  expect(screen.queryByRole("textbox", { name: /Edit/ })).not.toBeInTheDocument();
  expect(screen.getByRole("checkbox", { name: "Select all rows" })).toBeDisabled();
  expect(screen.getByRole("checkbox", { name: "Select row 2" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Add record" })).toBeDisabled();
  release(changesResponse(undoBody("undo-0")));
  await waitFor(() => expect(screen.queryByText("1 change")).not.toBeInTheDocument());
  expect(screen.getByRole("checkbox", { name: "Select row 2" })).toBeEnabled();
});

it("does not carry ticked rows over to the next page", async () => {
  setup({ rows: (url) => (url.searchParams.get("offset") === "0" ? bigPage(50, true) : bigPage(50, true)) });
  await screen.findByText("1–50 of about 12.4k");
  await userEvent.click(screen.getByRole("checkbox", { name: "Select row 1" }));
  expect(screen.getByRole("button", { name: /Delete/ })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Next page" }));
  await screen.findByText(/51–100/);
  expect(screen.queryByRole("button", { name: /Delete/ })).not.toBeInTheDocument();
  expect(screen.getByRole("checkbox", { name: "Select row 1" })).not.toBeChecked();
});

it("steps back a page after a save leaves the page empty, and says so when the offset is past the end", async () => {
  let saved = false;
  const { rowRequests } = setup({
    rows: (url) =>
      url.searchParams.get("offset") === "0"
        ? bigPage(50, true)
        : { ...ordersPage, rows: saved ? [] : [ordersPage.rows[0]], hasMore: false },
    changes: () => {
      saved = true;
      return changesResponse(undoBody("undo-0"));
    },
  });
  await screen.findByText("1–50 of about 12.4k");
  await userEvent.click(screen.getByRole("button", { name: "Next page" }));
  await screen.findByText("51–51");
  await userEvent.click(screen.getByRole("checkbox", { name: "Select row 1" }));
  await userEvent.click(screen.getByRole("button", { name: /Delete/ }));
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(rowRequests().at(-1)?.searchParams.get("offset")).toBe("0"));
  expect(nav.get()).not.toContain("offset");
});

it("says there are no rows on this page when the offset is past the end", async () => {
  nav.push("/databases/shop/tables?table=public.orders&offset=100");
  setup({ rows: () => ({ ...ordersPage, rows: [], hasMore: false }) });
  expect(await screen.findByText("No rows on this page.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Previous page" })).toBeEnabled();
});

const typedTables: Schema["tables"] = [
  {
    schema: "public",
    name: "orders",
    kind: "table",
    estimatedRows: 2,
    columns: [
      column("id", "integer"),
      { ...column("status", "order_status"), enumValues: ["new", "paid"] },
      { ...column("customer_id", "integer"), references: { schema: "public", table: "customers", column: "id" } },
      column("gift", "boolean"),
    ],
  },
  tables[1],
];
const typedPage: RowsPage = {
  columns: [
    { name: "id", type: "integer" },
    { name: "status", type: "order_status" },
    { name: "customer_id", type: "integer" },
    { name: "gift", type: "boolean" },
  ],
  rows: [["1", "new", "7", "t"]],
  hasMore: false,
};

it("offers the allowed values when filtering an enum or boolean column by equality, and free text otherwise", async () => {
  const { rowRequests } = setup({ tables: typedTables, rows: () => typedPage });
  await screen.findByRole("grid");
  await userEvent.click(screen.getByRole("button", { name: "Filters" }));
  expect(screen.getByLabelText("Value")).toHaveRole("textbox");
  await userEvent.selectOptions(screen.getByLabelText("Column"), "status");
  expect(within(screen.getByLabelText("Value")).getAllByRole("option").map((option) => option.textContent)).toEqual(["Choose a value", "new", "paid"]);
  await userEvent.click(screen.getByRole("button", { name: "Apply filter" }));
  expect(await screen.findByText("Enter a value.")).toBeInTheDocument();
  await userEvent.selectOptions(screen.getByLabelText("Operator"), "contains");
  expect(screen.getByLabelText("Value")).toHaveRole("textbox");
  await userEvent.selectOptions(screen.getByLabelText("Operator"), "does not equal");
  await userEvent.selectOptions(screen.getByLabelText("Column"), "gift");
  await userEvent.selectOptions(screen.getByLabelText("Value"), "false");
  await userEvent.click(screen.getByRole("button", { name: "Apply filter" }));
  await waitFor(() => expect(rowRequests().at(-1)?.searchParams.get("filters")).toBe(JSON.stringify([{ column: "gift", op: "neq", value: "false" }])));
});

it("opens the referenced table filtered to the row a foreign-key cell points to", async () => {
  const { rowRequests } = setup({ tables: typedTables, rows: () => typedPage });
  await userEvent.click(await screen.findByText("7"));
  await userEvent.click(screen.getByRole("button", { name: "Open the row customer_id points to" }));
  await waitFor(() => expect(rowRequests().at(-1)?.searchParams.get("table")).toBe("customers"));
  expect(rowRequests().at(-1)?.searchParams.get("filters")).toBe(JSON.stringify([{ column: "id", op: "eq", value: "7" }]));
  expect(screen.getByRole("button", { name: /customers/ })).toHaveAttribute("aria-current", "true");
});

it("stages a dropdown choice and saves it", async () => {
  const { changeBodies } = setup({ tables: typedTables, rows: () => typedPage });
  await userEvent.dblClick(await screen.findByText("true"));
  await userEvent.selectOptions(screen.getByRole("combobox", { name: "Edit gift" }), "false");
  expect(await screen.findByText("1 change")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(changeBodies()).toHaveLength(1));
  expect(changeBodies()[0].updates).toEqual([{ key: { id: "1" }, set: { gift: "f" } }]);
});
