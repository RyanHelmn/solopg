import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { RestoreDialog } from "./restore-dialog";

afterEach(() => vi.unstubAllGlobals());

const NOW = Math.floor(Date.now() / 1000);
const stamp = (seconds: number) => new Date(seconds * 1000).toISOString().slice(0, 19);
const localStamp = (seconds: number) => new Date(seconds * 1000 - new Date(seconds * 1000).getTimezoneOffset() * 60000).toISOString().slice(0, 19);
const posted = (seconds: number, replace = false) => expect.objectContaining({ method: "POST", body: JSON.stringify({ time: stamp(seconds).replace("T", " "), replace }) });

function setup(restore: { state: string; log: string }, databases: { name: string }[] = [{ name: "shop" }], onClose = vi.fn()) {
  const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
    const url = String(input);
    if (init?.method === "POST") return new Response(null, { status: 204 });
    if (url === "/api/databases/shop/restore") return new Response(JSON.stringify(restore));
    if (url === "/api/databases") return new Response(JSON.stringify(databases.map((d) => ({ size: "8 MB", exposed: false, parent: null, registered: true, ...d }))));
    if (url === "/api/backups") return new Response(JSON.stringify({ backups: [{ label: "old", type: "full", ok: true, finished: NOW - 7200 }, { label: "new", type: "incr", ok: true, finished: NOW - 1800 }, { label: "bad", type: "incr", ok: false, finished: NOW - 600 }] }));
    if (url === "/api/databases/shop_restored/urls") return new Response(JSON.stringify({ databaseUrl: "postgres://shop_restored:pw@10.0.0.2:6432/shop_restored", directUrl: "postgres://shop_restored:pw@10.0.0.2:5432/shop_restored" }));
    return new Response(JSON.stringify({}));
  });
  vi.stubGlobal("fetch", fetchMock);
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RestoreDialog name="shop" onClose={onClose} />
    </QueryClientProvider>,
  );
  return fetchMock;
}

it("restores from the newest good backup by default", async () => {
  const fetchMock = setup({ state: "none", log: "" });
  expect(await screen.findAllByRole("radio")).toHaveLength(5);
  await userEvent.click(screen.getByRole("button", { name: "Start restore" }));
  await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledWith("/api/databases/shop/restore", posted(NOW - 1799)));
});

it("restores from the backup that is picked", async () => {
  const fetchMock = setup({ state: "none", log: "" });
  await userEvent.click(await screen.findByRole("radio", { name: /Full backup/ }));
  await userEvent.click(screen.getByRole("button", { name: "Start restore" }));
  await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledWith("/api/databases/shop/restore", posted(NOW - 7199)));
});

it("replaces the database itself only after its name is typed", async () => {
  const fetchMock = setup({ state: "none", log: "" });
  await userEvent.click(await screen.findByRole("radio", { name: /shop itself/ }));
  await userEvent.click(screen.getByRole("button", { name: "Replace shop" }));
  expect(await screen.findByText("Type shop to confirm.")).toBeInTheDocument();
  expect(fetchMock).not.toHaveBeenCalledWith("/api/databases/shop/restore", expect.objectContaining({ method: "POST" }));
  await userEvent.type(screen.getByLabelText("Type shop to confirm"), "shop");
  await userEvent.click(screen.getByRole("button", { name: "Replace shop" }));
  await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledWith("/api/databases/shop/restore", posted(NOW - 1799, true)));
});

it("refuses another time outside the restorable range", async () => {
  const fetchMock = setup({ state: "none", log: "" });
  await userEvent.click(await screen.findByRole("radio", { name: /Another time/ }));
  fireEvent.change(screen.getByLabelText("Time"), { target: { value: localStamp(NOW - 9000) } });
  await userEvent.click(screen.getByRole("button", { name: "Start restore" }));
  expect(await screen.findByText(/after the oldest backup/)).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Time"), { target: { value: localStamp(NOW + 3600) } });
  await userEvent.click(screen.getByRole("button", { name: "Start restore" }));
  expect(fetchMock).not.toHaveBeenCalledWith("/api/databases/shop/restore", expect.objectContaining({ method: "POST" }));
});

it("sends another time, picked in local time, as UTC", async () => {
  const fetchMock = setup({ state: "none", log: "" });
  await userEvent.click(await screen.findByRole("radio", { name: /Another time/ }));
  fireEvent.change(screen.getByLabelText("Time"), { target: { value: localStamp(NOW - 3600) } });
  await userEvent.click(screen.getByRole("button", { name: "Start restore" }));
  await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledWith("/api/databases/shop/restore", posted(NOW - 3600)));
});

it("shows progress and the log while it runs", async () => {
  setup({ state: "running", log: "replaying changes up to 2026-01-31 14:05:00 UTC\n" });
  expect(await screen.findByText(/Restoring\. This updates/)).toBeInTheDocument();
  expect(screen.getByLabelText("Restore log")).toHaveTextContent("replaying changes");
  expect(screen.queryByRole("button", { name: "Start restore" })).not.toBeInTheDocument();
});

it("shows the new database's connection strings once it exists", async () => {
  setup({ state: "done", log: "restore finished\n" }, [{ name: "shop" }, { name: "shop_restored" }]);
  expect(await screen.findByRole("dialog", { name: "shop_restored is ready" })).toBeInTheDocument();
  expect(await screen.findByRole("tab", { name: "Connection strings" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Start restore" })).not.toBeInTheDocument();
});

it("offers the form again after a failure, with the log", async () => {
  setup({ state: "failed", log: "the backups could not give back shop\n" });
  expect(await screen.findByText(/The last restore failed/)).toBeInTheDocument();
  expect(await screen.findByRole("button", { name: "Start restore" })).toBeInTheDocument();
  expect(screen.getByLabelText("Restore log")).toHaveTextContent("could not give back shop");
});

it("closes itself when a running restore finishes", async () => {
  const restore = { state: "running", log: "replaying changes\n" };
  const onClose = vi.fn();
  setup(restore, undefined, onClose);
  expect(await screen.findByText(/Restoring\. This updates/)).toBeInTheDocument();
  restore.state = "done";
  await vi.waitFor(() => expect(onClose).toHaveBeenCalled(), { timeout: 5000 });
}, 8000);
