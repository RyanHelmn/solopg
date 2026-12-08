import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SettingsForm } from "./settings-form";

const config = { PIGSTY_HOME: "/root/pigsty", CLUSTER: "pg-meta", PUBLIC_HOST: "", PG_PORT: "5432", POOLER_PORT: "6432", API_PORT: "4400", WEB_PORT: "4401" };

function setup(values: Record<string, string> = config) {
  const fetchMock = vi.fn<typeof fetch>(async () => new Response("{}", { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SettingsForm config={values} />
    </QueryClientProvider>,
  );
  return fetchMock;
}

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const sent = (fetchMock: ReturnType<typeof setup>) =>
  fetchMock.mock.calls.filter(([, init]) => init?.method === "PATCH").map(([, init]) => JSON.parse(init?.body as string).key);

describe("SettingsForm", () => {
  it("shows an unset dashboard hostname and keeps the port editable", () => {
    setup({ ...config, DASHBOARD_HOST: "", DASHBOARD_EMAIL: "ops@example.test" });
    expect(screen.getByText("Dashboard hostname")).toBeInTheDocument();
    expect(screen.getByText("ops@example.test")).toBeInTheDocument();
    expect(screen.queryByLabelText("Certificate email")).not.toBeInTheDocument();
    expect(screen.getByText(/Not set: the dashboard is reached through an SSH tunnel/)).toBeInTheDocument();
    expect(screen.getByLabelText("Dashboard port")).toBeInTheDocument();
  });

  it("makes the dashboard port read-only when the hostname is set", () => {
    setup({ ...config, DASHBOARD_HOST: "dash.example.test" });
    expect(screen.getByText("dash.example.test")).toBeInTheDocument();
    expect(screen.queryByLabelText("Dashboard port")).not.toBeInTheDocument();
    expect(screen.getByText("4401")).toBeInTheDocument();
    expect(screen.getByLabelText("API port")).toBeInTheDocument();
  });

  it("saves only the fields that changed", async () => {
    const fetchMock = setup();
    const save = screen.getByRole("button", { name: "Save changes" });
    expect(save).toHaveAttribute("aria-disabled", "true");
    expect(screen.queryByLabelText("Pigsty directory")).not.toBeInTheDocument();

    await userEvent.type(screen.getByLabelText("Public hostname"), "db.example.test");
    await userEvent.click(save);
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const patches = fetchMock.mock.calls.filter(([, init]) => init?.method === "PATCH");
    expect(patches.map(([, init]) => JSON.parse(init?.body as string))).toEqual([
      { key: "PUBLIC_HOST", value: "db.example.test" },
    ]);
    await waitFor(() => expect(save).toHaveAttribute("aria-disabled", "true"));
    expect(screen.getByLabelText("Public hostname")).toHaveValue("db.example.test");
  });

  it("refuses a port that is not a number", async () => {
    const fetchMock = setup();
    await userEvent.clear(screen.getByLabelText("API port"));
    await userEvent.type(screen.getByLabelText("API port"), "abc");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Enter a port number between 1 and 65535.")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("keeps unsaved edits after a failed save and a refetch", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => Response.json({ message: "Cluster not found" }, { status: 400 }));
    vi.stubGlobal("fetch", fetchMock);
    const client = new QueryClient();
    const ui = (value: typeof config) => (
      <QueryClientProvider client={client}>
        <SettingsForm config={value} />
      </QueryClientProvider>
    );
    const { rerender } = render(ui(config));
    await userEvent.type(screen.getByLabelText("Public hostname"), "db.example.test");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Cluster not found")).toBeInTheDocument();
    rerender(ui({ ...config }));
    expect(screen.getByLabelText("Public hostname")).toHaveValue("db.example.test");
  });

  it("shows the Pigsty ports read-only", () => {
    setup();
    expect(screen.getByText("5432")).toBeInTheDocument();
    expect(screen.getByText("6432")).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "PostgreSQL port" })).not.toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Pooler port" })).not.toBeInTheDocument();
  });

  it("sends restart settings after the others and shows the tunnel dialog", async () => {
    const fetchMock = setup();
    await userEvent.clear(screen.getByLabelText("Dashboard port"));
    await userEvent.type(screen.getByLabelText("Dashboard port"), "4500");
    await userEvent.clear(screen.getByLabelText("API port"));
    await userEvent.type(screen.getByLabelText("API port"), "4410");
    await userEvent.type(screen.getByLabelText("Public hostname"), "db.example.test");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    const dialog = await screen.findByRole("dialog", { name: "The dashboard has moved to port 4500" });
    expect(sent(fetchMock)).toEqual(["PUBLIC_HOST", "API_PORT", "WEB_PORT"]);
    expect(dialog).toHaveTextContent("ssh -L 4500:127.0.0.1:4500 root@<this-server>");
    expect(screen.getByRole("link", { name: "http://localhost:4500" })).toHaveAttribute("href", "http://localhost:4500");
    expect(toast.success).toHaveBeenCalledWith("Settings saved. The API and dashboard are restarting.");
  });

  it("uses the restart message without the tunnel dialog when only the API port changes", async () => {
    setup();
    await userEvent.clear(screen.getByLabelText("API port"));
    await userEvent.type(screen.getByLabelText("API port"), "4410");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Settings saved. The API and dashboard are restarting."));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("does not show the tunnel dialog for other saves", async () => {
    setup();
    await userEvent.type(screen.getByLabelText("Public hostname"), "db.example.test");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Settings saved"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
