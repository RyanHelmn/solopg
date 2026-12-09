import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { UpdateCheck } from "./update-check";

afterEach(() => vi.unstubAllGlobals());

function setup(checked: Response) {
  const fetchMock = vi.fn<typeof fetch>(async (_, init) =>
    init?.method === "POST"
      ? checked
      : new Response(JSON.stringify({ installed: "v0.1.0", latest: "v0.1.0", available: false, updating: false })),
  );
  vi.stubGlobal("fetch", fetchMock);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <UpdateCheck />
    </QueryClientProvider>,
  );
  return fetchMock;
}

it("shows the installed version and finds a new release", async () => {
  const fetchMock = setup(
    new Response(JSON.stringify({ installed: "v0.1.0", latest: "v0.2.0", available: true, updating: false })),
  );
  expect(await screen.findByText("v0.1.0")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Check for updates" }));
  expect(fetchMock).toHaveBeenCalledWith("/api/update/check", expect.objectContaining({ method: "POST" }));
  expect(await screen.findByText(/Solopg v0.2.0 is available/)).toBeInTheDocument();
});

it("says so when the installed release is the latest", async () => {
  setup(new Response(JSON.stringify({ installed: "v0.1.0", latest: "v0.1.0", available: false, updating: false })));
  await userEvent.click(screen.getByRole("button", { name: "Check for updates" }));
  expect(await screen.findByText("This is the latest release.")).toBeInTheDocument();
});

it("shows why the check failed", async () => {
  setup(new Response(JSON.stringify({ message: "Could not reach GitHub to check for a new release." }), { status: 503 }));
  await userEvent.click(screen.getByRole("button", { name: "Check for updates" }));
  expect(await screen.findByText("Could not reach GitHub to check for a new release.")).toBeInTheDocument();
});
