import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useImperativeHandle, type Ref } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { EditorHandle, EditorState } from "./editor-handle";
import { SqlView } from "./sql-view";

const marks = vi.hoisted(() => ({ error: vi.fn() }));

vi.mock("./sql-editor", () => ({
  SqlEditor: ({
    initialDoc,
    onChange,
    onRun,
    editorRef,
  }: {
    initialDoc: string;
    onChange: (state: EditorState) => void;
    onRun: () => void;
    editorRef: Ref<EditorHandle>;
  }) => {
    useImperativeHandle(editorRef, () => ({ replaceDoc: () => {}, markError: marks.error, focus: () => {} }));
    const report = (target: HTMLTextAreaElement) =>
      onChange({ doc: target.value, from: target.selectionStart, to: target.selectionEnd });
    return (
      <textarea
        aria-label="SQL editor"
        defaultValue={initialDoc}
        onChange={(event) => report(event.target)}
        onSelect={(event) => report(event.currentTarget)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && event.ctrlKey) onRun();
        }}
      />
    );
  },
}));

const column = (name: string, type = "text") => ({ name, type });
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

function setup(queryResponse: () => Response) {
  const responses = { current: queryResponse };
  const fetchMock = vi.fn<typeof fetch>(async (input) =>
    String(input).includes("/explorer/schema") ? json({ tables: [] }) : responses.current(),
  );
  vi.stubGlobal("fetch", fetchMock);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const invalidate = vi.spyOn(client, "invalidateQueries");
  render(
    <QueryClientProvider client={client}>
      <SqlView name="shop" />
    </QueryClientProvider>,
  );
  const queryCalls = () => fetchMock.mock.calls.filter(([input]) => String(input).endsWith("/explorer/query"));
  return { queryCalls, invalidate, respondWith: (next: () => Response) => (responses.current = next) };
}

async function type(sql: string) {
  const editor = await screen.findByRole("textbox", { name: "SQL editor" });
  await userEvent.click(editor);
  await userEvent.paste(sql);
  return editor;
}

beforeEach(() => {
  localStorage.clear();
  marks.error.mockClear();
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(800);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(400);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("shows the empty state and disables Run until there is SQL", async () => {
  setup(() => json({ results: [], durationMs: 1 }));
  expect(screen.getByText(/Write a query and press/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Run" })).toBeDisabled();
  await type("select 1");
  expect(screen.getByRole("button", { name: "Run" })).toBeEnabled();
});

it("sends the SQL to the query route and shows the grid with status", async () => {
  const { queryCalls, invalidate } = setup(() =>
    json({ results: [{ command: "SELECT", rowCount: 1, columns: [column("id", "integer")], rows: [["7"]], truncated: false }], durationMs: 18 }),
  );
  await type("select id from orders");
  await userEvent.click(screen.getByRole("button", { name: "Run" }));
  expect(await screen.findByRole("grid", { name: "Query result" })).toBeInTheDocument();
  const [url, init] = queryCalls()[0];
  expect(url).toBe("/api/databases/shop/explorer/query");
  expect(JSON.parse(String(init?.body))).toEqual({ sql: "select id from orders" });
  expect(screen.getByText("1 row")).toBeInTheDocument();
  expect(screen.getByText("18 ms")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Export CSV" })).toBeInTheDocument();
  expect(invalidate).not.toHaveBeenCalled();
  expect(localStorage.getItem("solopg:sql-draft:shop")).toBe("select id from orders");
});

it("shows one tab per statement and invalidates the explorer cache after DDL", async () => {
  const { invalidate } = setup(() =>
    json({
      results: [
        { command: "CREATE", rowCount: null, columns: [], rows: [], truncated: false },
        { command: "SELECT", rowCount: 2, columns: [column("id", "integer")], rows: [["1"], ["2"]], truncated: false },
      ],
      durationMs: 1234,
    }),
  );
  await type("create table t(); select 1");
  await userEvent.click(screen.getByRole("button", { name: "Run" }));
  expect(await screen.findByRole("tab", { name: "CREATE" })).toBeInTheDocument();
  expect(screen.getByText("CREATE done")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("tab", { name: "SELECT 2" }));
  expect(await screen.findByRole("grid")).toBeInTheDocument();
  expect(screen.getByText("1.2 s")).toBeInTheDocument();
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ["explorer", "shop"] });
});

it("shows an SQL error with detail, hint and line and column, and marks the editor", async () => {
  setup(() =>
    json({ error: { message: 'syntax error at or near "frm"', hint: "Did you mean from?", position: 20 }, durationMs: 3 }),
  );
  await type("select 1;\nselect * frm t;");
  await userEvent.click(screen.getByRole("button", { name: "Run" }));
  expect(await screen.findByText('syntax error at or near "frm"')).toBeInTheDocument();
  expect(screen.getByText("Line 2, column 10")).toBeInTheDocument();
  expect(screen.getByText("Hint: Did you mean from?")).toBeInTheDocument();
  expect(marks.error).toHaveBeenLastCalledWith(19);
});

it("runs only the selected text and maps the error back to the document", async () => {
  const { queryCalls } = setup(() => json({ error: { message: "boom", position: 3 }, durationMs: 1 }));
  const editor = (await type("select 1;\nselect * frm t;")) as HTMLTextAreaElement;
  editor.setSelectionRange(10, 24);
  fireEvent.select(editor);
  await userEvent.click(await screen.findByRole("button", { name: "Run selection" }));
  expect(JSON.parse(String(queryCalls()[0][1]?.body))).toEqual({ sql: "select * frm t" });
  expect(await screen.findByText("Line 2, column 3")).toBeInTheDocument();
  expect(marks.error).toHaveBeenLastCalledWith(12);
});

it("shows an ApiError message in the same panel", async () => {
  setup(() => json({ message: "Database is not registered" }, 404));
  await type("select 1");
  await userEvent.click(screen.getByRole("button", { name: "Run" }));
  expect(await screen.findByText("Database is not registered")).toBeInTheDocument();
});

it("records history and clears it", async () => {
  setup(() => json({ results: [{ command: "SELECT", rowCount: 1, columns: [column("a")], rows: [["1"]], truncated: false }], durationMs: 1 }));
  await type("select 1");
  await userEvent.click(screen.getByRole("button", { name: "Run" }));
  await screen.findByRole("grid");
  await userEvent.click(screen.getByRole("button", { name: "History" }));
  expect(await screen.findByText("select 1")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Clear history" }));
  await waitFor(() => expect(screen.getByText("Queries you run appear here.")).toBeInTheDocument());
});

it("shows the first tab again when a later run has fewer statements", async () => {
  const statement = (command: string) => ({ command, rowCount: null, columns: [], rows: [], truncated: false });
  const { respondWith } = setup(() =>
    json({ results: ["ONE", "TWO", "THREE", "FOUR"].map(statement), durationMs: 1 }),
  );
  await type("select 1");
  await userEvent.click(screen.getByRole("button", { name: "Run" }));
  await userEvent.click(await screen.findByRole("tab", { name: "FOUR" }));
  expect(screen.getByText("FOUR done")).toBeInTheDocument();
  respondWith(() => json({ results: ["ALPHA", "BETA"].map(statement), durationMs: 1 }));
  await userEvent.click(screen.getByRole("button", { name: "Run" }));
  expect(await screen.findByRole("tab", { name: "ALPHA" })).toHaveAttribute("aria-selected", "true");
  expect(screen.getByText("ALPHA done")).toBeInTheDocument();
});
