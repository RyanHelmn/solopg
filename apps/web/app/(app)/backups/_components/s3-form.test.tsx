import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Backups } from "../_hooks/use-backups";
import { S3Form } from "./s3-form";

const s3 = { endpoint: "acct.r2.cloudflarestorage.com", region: "auto", bucket: "my-bucket", path: "pgbackrest", key: "AKIA123", secret: true, retentionDays: 30 };
const base: Backups = {
  method: "local",
  s3: { ...s3, endpoint: "", region: "", bucket: "", key: "", secret: false, retentionDays: 14 },
  schedule: [],
  job: "none",
  repository: { ok: true, message: "", encrypted: false },
  backups: [],
};

function setup(backups: Backups, response: unknown = { ...backups, passphraseCreated: false, passphrase: null }) {
  const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify(response), { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <S3Form backups={backups} />
    </QueryClientProvider>,
  );
  return { fetchMock, client };
}

const body = (fetchMock: ReturnType<typeof setup>["fetchMock"]) => JSON.parse(fetchMock.mock.calls[0][1]?.body as string);

async function fill(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Endpoint"), "acct.r2.cloudflarestorage.com");
  await user.type(screen.getByLabelText("Region"), "auto");
  await user.type(screen.getByLabelText("Bucket"), "my-bucket");
  await user.type(screen.getByLabelText("Access key"), "AKIA123");
  await user.type(screen.getByLabelText("Secret key"), "s3cr3t/+=");
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("S3Form", () => {
  it("shows the local note and the defaults", () => {
    setup(base);
    expect(screen.getByText(/Backups will stop going to this server's disk/)).toBeInTheDocument();
    expect(screen.getByLabelText("Folder")).toHaveValue("pgbackrest");
    expect(screen.getByLabelText("Keep backups for (days)")).toHaveValue("14");
  });

  it("rejects bad values and sends nothing", async () => {
    const user = userEvent.setup();
    const { fetchMock } = setup(base);
    await user.type(screen.getByLabelText("Endpoint"), "https://example.com");
    await user.type(screen.getByLabelText("Bucket"), "A");
    await user.clear(screen.getByLabelText("Keep backups for (days)"));
    await user.type(screen.getByLabelText("Keep backups for (days)"), "400");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Enter the host name only, without https://.")).toBeInTheDocument();
    expect(screen.getByLabelText("Endpoint")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("Enter a number from 1 to 365.")).toBeInTheDocument();
    expect(screen.getByText("Enter the secret key. Use letters, digits and / + = _ - only.")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends the secret when typed", async () => {
    const user = userEvent.setup();
    const { fetchMock } = setup(base);
    await fill(user);
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(fetchMock.mock.calls[0][0]).toBe("/api/backups/s3");
    expect(fetchMock.mock.calls[0][1]?.method).toBe("PUT");
    expect(body(fetchMock)).toEqual({
      endpoint: "acct.r2.cloudflarestorage.com",
      region: "auto",
      bucket: "my-bucket",
      path: "pgbackrest",
      key: "AKIA123",
      secret: "s3cr3t/+=",
      retentionDays: 14,
    });
  });

  it("leaves the secret out when blank and one is stored", async () => {
    const user = userEvent.setup();
    const { fetchMock } = setup({ ...base, method: "s3", s3 });
    expect(screen.getByLabelText("Secret key")).toHaveAttribute("placeholder", "A secret key is stored");
    expect(screen.getByLabelText("Endpoint")).toHaveValue(s3.endpoint);
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(body(fetchMock)).toEqual({ ...s3, secret: undefined, retentionDays: 30 });
    expect("secret" in body(fetchMock)).toBe(false);
  });

  it("disables the form for a repository set up elsewhere", () => {
    setup({ ...base, method: "other" });
    expect(screen.getByLabelText("Endpoint")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  });

  it("shows the passphrase once, and only lets it close after the box is ticked", async () => {
    const user = userEvent.setup();
    const { client } = setup(base, { ...base, method: "s3", passphraseCreated: true, passphrase: "correct horse" });
    await fill(user);
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("correct horse")).toBeInTheDocument();
    expect(screen.getByText(/shown only this once/)).toBeInTheDocument();
    expect(JSON.stringify(client.getQueryCache().getAll().map((q) => q.state.data))).not.toContain("correct horse");
    const close = screen.getByRole("button", { name: "Close" });
    expect(close).toBeDisabled();
    await user.click(screen.getByLabelText("I have saved it"));
    await user.click(close);
    expect(screen.queryByText("correct horse")).not.toBeInTheDocument();
  });

  it("explains how to fetch the passphrase when it was not sent", async () => {
    const user = userEvent.setup();
    setup(base, { ...base, method: "s3", passphraseCreated: true, passphrase: null });
    await fill(user);
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText(/was not sent to your browser/)).toBeInTheDocument();
    expect(screen.getByText("solopg backup passphrase")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Close" })).toBeDisabled();
    await user.click(screen.getByLabelText("I have saved it"));
    expect(screen.getByRole("button", { name: "Close" })).toBeEnabled();
  });

  it("does not open the dialog when no passphrase was created", async () => {
    const user = userEvent.setup();
    setup({ ...base, method: "s3", s3 });
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Save" })).toBeEnabled());
    expect(screen.queryByText("Your backup passphrase")).not.toBeInTheDocument();
  });

  it("shows the error from the server", async () => {
    const user = userEvent.setup();
    setup({ ...base, method: "s3", s3 });
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ message: "The bucket does not exist." }), { status: 400 })));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("The bucket does not exist.")).toBeInTheDocument();
  });
});
