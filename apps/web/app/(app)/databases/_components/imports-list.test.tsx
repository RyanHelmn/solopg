import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { ImportsList } from "./imports-list";

afterEach(() => vi.unstubAllGlobals());

function setup() {
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async (input) => {
      const url = String(input);
      if (url.endsWith("/imports/broken")) return new Response(JSON.stringify({ state: "failed", log: "pg_restore: error" }));
      return new Response(
        JSON.stringify([
          { name: "copying", state: "running" },
          { name: "broken", state: "failed" },
          { name: "finished", state: "done" },
        ]),
      );
    }),
  );
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ImportsList />
    </QueryClientProvider>,
  );
}

it("shows running and failed imports but not done ones", async () => {
  setup();
  expect(await screen.findByText("copying")).toBeInTheDocument();
  expect(screen.getByText("Copying…")).toBeInTheDocument();
  expect(screen.getByText("broken")).toBeInTheDocument();
  expect(screen.getByText("Failed")).toBeInTheDocument();
  expect(screen.getByText("The log says why. If a database was created, delete it before importing again.")).toBeInTheDocument();
  expect(screen.queryByText("finished")).not.toBeInTheDocument();
});

it("opens the log of an import", async () => {
  setup();
  await userEvent.click(await screen.findByRole("button", { name: "View log for broken" }));
  expect(await screen.findByText("pg_restore: error")).toBeInTheDocument();
});
