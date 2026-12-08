import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { PublicHostStatus } from "./public-host-status";

afterEach(() => vi.unstubAllGlobals());

function setup(dns: object, status: object) {
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async (url) => new Response(JSON.stringify(String(url).includes("public-dns") ? dns : status))),
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PublicHostStatus />
    </QueryClientProvider>,
  );
}

it("says the hostname points elsewhere and the certificate is missing", async () => {
  setup({ host: "db.example.test", addresses: ["203.0.113.9"], pointsHere: false }, { pooler_tls: "no" });
  expect(await screen.findByText("DNS: points to 203.0.113.9, which is not this server")).toBeInTheDocument();
  expect(await screen.findByText(/not installed/)).toBeInTheDocument();
});

it("says when both are ready", async () => {
  setup({ host: "db.example.test", addresses: ["203.0.113.7"], pointsHere: true }, { pooler_tls: "yes" });
  expect(await screen.findByText("DNS: points to this server")).toBeInTheDocument();
  expect(await screen.findByText("Certificate: installed")).toBeInTheDocument();
});
