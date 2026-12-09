import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { RestoreDialog } from "./restore-dialog";

afterEach(() => vi.unstubAllGlobals());

const NOW = Math.floor(Date.now() / 1000);
const stamp = (seconds: number) => new Date(seconds * 1000).toISOString().slice(0, 19);

function setup(restore: { state: string; log: string }, databases: { name: string }[] = [{ name: "shop" }]) {
  const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
    const url = String(input);
    if (init?.method === "POST") return new Response(null, { status: 204 });
    if (url === "/api/databases/shop/restore") return new Response(JSON.stringify(restore));
    if (url === "/api/databases") return new Response(JSON.stringify(databases.map((d) => ({ size: "8 MB", exposed: false, parent: null, registered: true, ...d }))));
    if (url === "/api/backups") return new Response(JSON.stringify({ backups: [{ ok: true, finished: NOW - 7200 }] }));
    if (url === "/api/databases/shop_restored/urls") return new Response(JSON.stringify({ databaseUrl: "postgres://shop_restored:pw@10.0.0.2:6432/shop_restored", directUrl: "postgres://shop_restored:pw@10.0.0.2:5432/shop_restored" }));
    return new Response(JSON.stringify({}));
  });
  vi.stubGlobal("fetch", fetchMock);
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RestoreDialog name="shop" onClose={vi.fn()} />
    </QueryClientProvider>,
  );
  return fetchMock;
}

it("refuses a time outside the restorable range", async () => {
  const fetchMock = setup({ state: "none", log: "" });
  fireEvent.change(await screen.findByLabelText("Time (UTC)"), { target: { value: stamp(NOW - 9000) } });
  await userEvent.click(screen.getByRole("button", { name: "Start restore" }));
  expect(await screen.findByText(/after the earliest one below/)).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Time (UTC)"), { target: { value: stamp(NOW + 3600) } });
  await userEvent.click(screen.getByRole("button", { name: "Start restore" }));
  expect(fetchMock).not.toHaveBeenCalledWith("/api/databases/shop/restore", expect.objectContaining({ method: "POST" }));
});

it("starts a restore with the picked time as UTC", async () => {
  const fetchMock = setup({ state: "none", log: "" });
  const at = stamp(NOW - 3600);
  fireEvent.change(await screen.findByLabelText("Time (UTC)"), { target: { value: at } });
  await userEvent.click(screen.getByRole("button", { name: "Start restore" }));
  await vi.waitFor(() =>
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/databases/shop/restore",
      expect.objectContaining({ method: "POST", body: JSON.stringify({ time: at.replace("T", " ") }) }),
    ),
  );
});

it("shows progress and the log while it runs", async () => {
  setup({ state: "running", log: "replaying changes up to 2026-01-31 14:05:00 UTC\n" });
  expect(await screen.findByText(/Restoring\. This updates/)).toBeInTheDocument();
  expect(screen.getByLabelText("Restore log")).toHaveTextContent("replaying changes");
  expect(screen.queryByRole("button", { name: "Start restore" })).not.toBeInTheDocument();
});

it("shows the new database's connection strings once it exists", async () => {
  setup({ state: "done", log: "restore finished\n" }, [{ name: "shop" }, { name: "shop_restored" }]);
  expect(await screen.findByText("shop_restored")).toBeInTheDocument();
  expect(await screen.findByRole("tab", { name: "Connection strings" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Start restore" })).not.toBeInTheDocument();
});

it("offers the form again after a failure, with the log", async () => {
  setup({ state: "failed", log: "the backups could not give back shop\n" });
  expect(await screen.findByText(/The last restore failed/)).toBeInTheDocument();
  expect(await screen.findByRole("button", { name: "Start restore" })).toBeInTheDocument();
  expect(screen.getByLabelText("Restore log")).toHaveTextContent("could not give back shop");
});
