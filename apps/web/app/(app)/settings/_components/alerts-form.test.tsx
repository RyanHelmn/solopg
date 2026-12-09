import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Alerts } from "../_hooks/use-alerts";
import { AlertsForm } from "./alerts-form";

const alerts: Alerts = {
  webhook: true,
  smtpUrl: "smtps://smtp.example.test:465",
  smtpUser: "mailer",
  smtpPassword: true,
  mailFrom: "solopg@example.test",
  mailTo: "ops@example.test",
  diskPercent: 85,
  backupHours: 30,
  certDays: 14,
  checks: [],
};

function setup(values: Alerts = alerts) {
  const fetchMock = vi.fn<typeof fetch>(async (_, init) =>
    init?.method === "POST" ? new Response(null, { status: 204 }) : Response.json(values),
  );
  vi.stubGlobal("fetch", fetchMock);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AlertsForm alerts={values} />
    </QueryClientProvider>,
  );
  return fetchMock;
}

const puts = (fetchMock: ReturnType<typeof setup>) =>
  fetchMock.mock.calls.filter(([, init]) => init?.method === "PUT").map(([, init]) => JSON.parse(init?.body as string));

afterEach(() => vi.unstubAllGlobals());

describe("AlertsForm", () => {
  it("refuses a webhook that is not https", async () => {
    const fetchMock = setup();
    await userEvent.type(screen.getByLabelText("Webhook address"), "http://hooks.example.test/x");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("The address must start with https://")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("leaves the stored secrets out of the request when untouched", async () => {
    const fetchMock = setup();
    await userEvent.clear(screen.getByLabelText("User"));
    await userEvent.type(screen.getByLabelText("User"), "other");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(puts(fetchMock)).toHaveLength(1));
    const [body] = puts(fetchMock);
    expect(body).not.toHaveProperty("webhook");
    expect(body).not.toHaveProperty("smtpPassword");
    expect(body).toMatchObject({ smtpUser: "other", diskPercent: 85 });
  });

  it("sends an empty webhook when it is removed", async () => {
    const fetchMock = setup();
    expect(screen.getByLabelText("Webhook address")).toHaveAttribute("placeholder", "Stored. Type a new address to replace it.");
    await userEvent.click(screen.getAllByRole("button", { name: "Remove" })[0]);
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(puts(fetchMock)).toHaveLength(1));
    const [body] = puts(fetchMock);
    expect(body.webhook).toBe("");
    expect(body).not.toHaveProperty("smtpPassword");
  });

  it("disables the test alert while there are unsaved changes", async () => {
    setup();
    const test = screen.getByRole("button", { name: "Send a test alert" });
    expect(test).toBeEnabled();
    await userEvent.type(screen.getByLabelText("User"), "x");
    expect(test).toBeDisabled();
    expect(screen.getByText("Save first")).toBeInTheDocument();
  });
});
