import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { ConnectionStrings } from "./connection-strings";

const urls = {
  databaseUrl: "postgres://app:secret@10.0.0.1:6432/app",
  directUrl: "postgres://app:secret@10.0.0.1:5432/app",
};
const env = `DATABASE_URL="${urls.databaseUrl}"\nDIRECT_URL="${urls.directUrl}"`;

function setup(exposed = false, publicHost = "db.example.test") {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  client.setQueryData(["config"], { PUBLIC_HOST: publicHost, PG_PORT: "5432", POOLER_PORT: "6432" });
  render(
    <QueryClientProvider client={client}>
      <ConnectionStrings urls={urls} exposed={exposed} />
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

const code = (text: string) => screen.queryByText((_, el) => el?.tagName === "CODE" && el.textContent === text);

describe("ConnectionStrings", () => {
  it("opens on the .env tab, masked until Reveal is pressed, and copies both lines", async () => {
    const user = setup();
    expect(screen.getByRole("tab", { name: ".env" })).toHaveAttribute("aria-selected", "true");
    expect(code(env)).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Copy .env" }));
    expect(await navigator.clipboard.readText()).toBe(env);

    await user.click(screen.getByRole("button", { name: "Reveal" }));
    expect(code(env)).toBeInTheDocument();
  });

  it("masks the connection strings until Reveal is pressed", async () => {
    const user = setup();
    await user.click(screen.getByRole("tab", { name: "Connection strings" }));
    expect(screen.getByText("Pooled (DATABASE_URL)")).toBeInTheDocument();
    expect(screen.getByText("Direct (DIRECT_URL)")).toBeInTheDocument();
    expect(screen.queryByText(urls.databaseUrl)).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Reveal" }));
    expect(screen.getByText(urls.databaseUrl)).toBeInTheDocument();
    expect(screen.getByText(urls.directUrl)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Hide" }));
    expect(screen.queryByText(urls.databaseUrl)).not.toBeInTheDocument();
  });

  it("copies the real value even while masked", async () => {
    const user = setup();
    await user.click(screen.getByRole("tab", { name: "Connection strings" }));
    await user.click(screen.getByRole("button", { name: /copy direct/i }));
    expect(await navigator.clipboard.readText()).toBe(urls.directUrl);
    await user.click(screen.getByRole("button", { name: /copy pooled/i }));
    expect(await navigator.clipboard.readText()).toBe(urls.databaseUrl);
  });

  it("splits the credentials into fields and masks only the password", async () => {
    const user = setup();
    await user.click(screen.getByRole("tab", { name: "Credentials" }));
    for (const value of ["10.0.0.1", "6432", "5432"]) expect(screen.getByText(value)).toBeInTheDocument();
    expect(screen.getAllByText("app")).toHaveLength(2);
    expect(screen.queryByText("secret")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Copy Password" }));
    expect(await navigator.clipboard.readText()).toBe("secret");
    await user.click(screen.getByRole("button", { name: "Reveal" }));
    expect(screen.getByText("secret")).toBeInTheDocument();
  });

  it("adds the public strings for an exposed database", async () => {
    const user = setup(true);
    await user.click(screen.getByRole("tab", { name: "Connection strings" }));
    await user.click(screen.getByRole("button", { name: "Reveal" }));
    const internet = within(screen.getByRole("region", { name: "From the internet" }));
    expect(internet.getByText("postgres://app:secret@db.example.test:6432/app?sslmode=verify-full")).toBeInTheDocument();
    expect(internet.getByText("postgres://app:secret@db.example.test:5432/app?sslmode=require")).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "From the private network" })).getByText(urls.directUrl)).toBeInTheDocument();
  });

  it("shows only the private strings when exposed without a public hostname", () => {
    setup(true, "");
    expect(screen.queryByText("From the internet")).not.toBeInTheDocument();
  });
});
