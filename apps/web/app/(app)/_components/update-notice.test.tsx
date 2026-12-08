import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { UpdateNotice } from "./update-notice";

afterEach(() => vi.unstubAllGlobals());

function setup(update: object) {
  const fetchMock = vi.fn<typeof fetch>(async (_, init) =>
    init?.method === "POST" ? new Response(null, { status: 204 }) : new Response(JSON.stringify(update)),
  );
  vi.stubGlobal("fetch", fetchMock);
  const { container } = render(
    <QueryClientProvider client={new QueryClient()}>
      <UpdateNotice />
    </QueryClientProvider>,
  );
  return { fetchMock, container };
}

it("offers the update and starts it", async () => {
  const { fetchMock } = setup({ installed: "v0.1.0", latest: "v0.2.0", available: true, updating: false });
  await userEvent.click(await screen.findByRole("button", { name: "Update now" }));
  expect(fetchMock).toHaveBeenCalledWith("/api/update", expect.objectContaining({ method: "POST" }));
  expect(await screen.findByText(/Updating to v0.2.0/)).toBeInTheDocument();
});

it("shows progress while the server is updating", async () => {
  setup({ installed: "v0.1.0", latest: "v0.2.0", available: true, updating: true });
  expect(await screen.findByText(/Updating to v0.2.0/)).toBeInTheDocument();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});

it("shows nothing when up to date", async () => {
  const { fetchMock, container } = setup({ installed: "v0.2.0", latest: "v0.2.0", available: false, updating: false });
  await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
  expect(container).toBeEmptyDOMElement();
});
