import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { ImportDialog } from "./import-dialog";

afterEach(() => vi.unstubAllGlobals());

function setup(fetchMock: typeof fetch) {
  vi.stubGlobal("fetch", fetchMock);
  const onClose = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ImportDialog onClose={onClose} />
    </QueryClientProvider>,
  );
  return onClose;
}

it("refuses a connection string that is not postgres", async () => {
  const user = userEvent.setup();
  const fetchMock = vi.fn<typeof fetch>(async () => new Response(null, { status: 204 }));
  setup(fetchMock);
  await user.type(screen.getByLabelText("Database name"), "shop");
  await user.type(screen.getByLabelText("Connection string"), "mysql://u:p@h/db");
  await user.click(screen.getByRole("button", { name: "Start import" }));
  expect(await screen.findByText(/starts with postgres:\/\//)).toBeInTheDocument();
  expect(fetchMock).not.toHaveBeenCalled();
});

it("posts the name and url, then closes", async () => {
  const user = userEvent.setup();
  const fetchMock = vi.fn<typeof fetch>(async (_input, init) =>
    init?.method === "POST" ? new Response(null, { status: 204 }) : new Response(JSON.stringify([])),
  );
  const onClose = setup(fetchMock);
  expect(screen.getByLabelText("Connection string")).toHaveAttribute("type", "password");
  await user.type(screen.getByLabelText("Database name"), "My Shop");
  await user.type(screen.getByLabelText("Connection string"), "postgresql://u:p@h/db");
  await user.click(screen.getByRole("button", { name: "Start import" }));
  await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(fetchMock).toHaveBeenCalledWith(
    "/api/imports",
    expect.objectContaining({ method: "POST", body: JSON.stringify({ name: "my_shop", url: "postgresql://u:p@h/db" }) }),
  );
});

it("shows the API error", async () => {
  const user = userEvent.setup();
  setup(vi.fn<typeof fetch>(async () => new Response(JSON.stringify({ message: "Could not connect" }), { status: 400 })));
  await user.type(screen.getByLabelText("Database name"), "shop");
  await user.type(screen.getByLabelText("Connection string"), "postgres://u:p@h/db");
  await user.click(screen.getByRole("button", { name: "Start import" }));
  expect(await screen.findByText("Could not connect")).toBeInTheDocument();
});
