import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StatusView } from "./status-view";

function setup(status: Record<string, string>) {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  client.setQueryData(["status"], status);
  client.setQueryData(["config"], { PG_PORT: "5433" });
  render(
    <QueryClientProvider client={client}>
      <StatusView />
    </QueryClientProvider>,
  );
}

describe("StatusView", () => {
  it("flags a failed check and a port that differs from Settings", () => {
    setup({ pigsty: "yes", role: "replica", postgres_port: "5432", tools: "" });
    expect(screen.getAllByText("OK")).toHaveLength(1);
    expect(screen.getByText("Needs attention")).toBeInTheDocument();
    expect(screen.getByText(/This server is a replica/)).toBeInTheDocument();
    expect(screen.getByText(/Settings has 5433 here instead/)).toBeInTheDocument();
    expect(screen.queryByText("Tools")).not.toBeInTheDocument();
  });
});
