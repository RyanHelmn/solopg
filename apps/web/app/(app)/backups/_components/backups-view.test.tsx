import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Backups } from "../_hooks/use-backups";
import { BackupsView } from "./backups-view";

const WEEKLY = ["00 01 * * 0 /pg/bin/pg-backup full", "00 01 * * 1-6 /pg/bin/pg-backup incr"];
const base: Backups = {
  method: "local",
  s3: { endpoint: "", region: "", bucket: "", path: "pgbackrest", key: "", secret: false, retentionDays: 14 },
  schedule: WEEKLY,
  job: "none",
  repository: { ok: true, message: "", encrypted: false },
  backups: [{ label: "20260101-010000F", type: "full", started: 1767229200, finished: 1767229300, size: 1536, repoSize: 2 * 1024 * 1024, ok: true }],
};

function setup(data: Backups, section: "overview" | "storage" | "restore" = "overview") {
  const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
    const url = String(input);
    if (url === "/api/backups/log") return new Response(JSON.stringify({ log: "backup started" }));
    if (url === "/api/backups/now" && init?.method === "POST") return new Response(null, { status: 204 });
    return new Response(JSON.stringify(data));
  });
  vi.stubGlobal("fetch", fetchMock);
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <BackupsView section={section} />
    </QueryClientProvider>,
  );
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("BackupsView", () => {
  it("shows local backups with the weekly schedule in words", async () => {
    setup(base);
    expect(await screen.findByText("This server's disk")).toBeInTheDocument();
    expect(screen.getByText("Full backup every Sunday at 01:00, incremental on the other days")).toBeInTheDocument();
    expect(screen.getByText(/Encrypted: no/)).toBeInTheDocument();
    expect(screen.getByText("Size on disk")).toBeInTheDocument();
    expect(screen.getByText("1.5 KB")).toBeInTheDocument();
    expect(screen.getByText("2.0 MB")).toBeInTheDocument();
  });

  it("describes the daily schedule, raw lines and no schedule", async () => {
    setup({ ...base, schedule: ["00 01 * * * /pg/bin/pg-backup full"] });
    expect(await screen.findByText("Full backup every day at 01:00")).toBeInTheDocument();
  });

  it("shows unknown schedule lines as code", async () => {
    setup({ ...base, schedule: ["30 02 * * * /pg/bin/pg-backup full"] });
    expect((await screen.findByText("30 02 * * * /pg/bin/pg-backup full")).tagName).toBe("CODE");
  });

  it("says when there is no schedule and no backups", async () => {
    setup({ ...base, schedule: [], backups: [] });
    expect(await screen.findByText("No schedule is set.")).toBeInTheDocument();
    expect(screen.getByText("No backups yet.")).toBeInTheDocument();
  });

  it("shows the bucket, a failing repository and failed backups", async () => {
    const s3 = { endpoint: "e.example.com", region: "auto", bucket: "bk", path: "pg", key: "K", secret: true, retentionDays: 7 };
    setup({
      ...base,
      method: "s3",
      s3,
      repository: { ok: false, message: "Cannot reach the bucket", encrypted: true },
      backups: [{ ...base.backups[0], ok: false }],
    });
    expect(await screen.findByText("bk/pg at e.example.com")).toBeInTheDocument();
    expect(screen.getByText(/Cannot reach the bucket\. Encrypted: yes/)).toBeInTheDocument();
    expect(screen.getByText("Size in the bucket")).toBeInTheDocument();
    expect(screen.getByText("Failed")).toBeInTheDocument();
  });

  it("shows the restore range from the oldest good backup, and the command", async () => {
    setup({ ...base, backups: [base.backups[0], { ...base.backups[0], label: "old-failed", finished: 1767000000, ok: false }, { ...base.backups[0], label: "old", finished: 1767142800 }] }, "restore");
    expect(await screen.findByText("2025-12-31 01:00:00 UTC")).toBeInTheDocument();
    expect(screen.getByText('sudo solopg restore --all --time "YYYY-MM-DD HH:MM:SS"')).toBeInTheDocument();
    expect(screen.getByText('sudo solopg restore <database> --time "YYYY-MM-DD HH:MM:SS"')).toBeInTheDocument();
    expect(screen.getByText("Restore to a point in time")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copy whole-server restore command" })).toBeInTheDocument();
  });

  it("says there is nothing to restore from without a good backup", async () => {
    setup({ ...base, backups: [{ ...base.backups[0], ok: false }] }, "restore");
    expect(await screen.findByText(/nothing to restore from yet/)).toBeInTheDocument();
  });

  it("limits recent backups to ten", async () => {
    setup({ ...base, backups: Array.from({ length: 12 }, (_, i) => ({ ...base.backups[0], label: `b${i}` })) });
    await screen.findByText("This server's disk");
    expect(screen.getAllByRole("row")).toHaveLength(11);
  });

  it("turns the form off for a repository set up elsewhere", async () => {
    setup({ ...base, method: "other" }, "storage");
    expect(await screen.findByLabelText("Endpoint")).toBeDisabled();
  });

  it("starts a backup and shows it running", async () => {
    const user = userEvent.setup();
    const fetchMock = setup(base);
    await user.click(await screen.findByRole("button", { name: "Back up now" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith("/api/backups/now", expect.objectContaining({ method: "POST" })));
    expect(await screen.findByText(/A full backup is running/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Back up now" })).toBeDisabled();
  });

  it("disables Back up now while running and polls", async () => {
    const fetchMock = setup({ ...base, job: "running" });
    expect(await screen.findByText(/A full backup is running/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Back up now" })).toBeDisabled();
    await waitFor(() => expect(fetchMock.mock.calls.filter(([url]) => url === "/api/backups").length).toBeGreaterThan(1), { timeout: 5000 });
  }, 8000);

  it("opens the log", async () => {
    const user = userEvent.setup();
    setup({ ...base, job: "failed" });
    expect(await screen.findByText(/last full backup failed/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "View log" }));
    expect(await screen.findByText("backup started")).toBeInTheDocument();
  });

  it("shows a load error with a retry", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ message: "pgBackRest is not installed." }), { status: 500 })));
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <BackupsView section="overview" />
      </QueryClientProvider>,
    );
    expect(await screen.findByText("pgBackRest is not installed.")).toBeInTheDocument();
  });
});
