import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { Database } from "../types";
import { DatabaseList } from "./database-list";

const db = (name: string, extra: Partial<Database> = {}): Database => ({
  name,
  size: "8 MB",
  exposed: false,
  parent: null,
  registered: true,
  ...extra,
});

async function openMenu(name: string) {
  await userEvent.click(screen.getByRole("button", { name: `More actions for ${name}` }));
}

const databases = [
  db("shop"),
  db("shop_staging", { parent: "shop", exposed: true }),
  db("blog"),
  db("legacy", { registered: false }),
  db("solopg", { registered: false }),
  db("meta", { registered: false }),
];

describe("DatabaseList", () => {
  it("nests branches under their parent", async () => {
    render(<DatabaseList databases={databases} canExpose />);
    const branches = screen.getByRole("list", { name: "Branches of shop" });
    expect(within(branches).getByText("shop_staging")).toBeInTheDocument();
    expect(within(branches).getByText("Exposed")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Branches of blog" })).not.toBeInTheDocument();
    expect(within(branches).getByText("staging")).toBeInTheDocument();
    await openMenu("shop_staging");
    expect(screen.getByRole("menuitem", { name: "Refresh from shop" })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "New branch" })).not.toBeInTheDocument();
  });

  it("lists unregistered databases in a separate group without actions", () => {
    render(<DatabaseList databases={databases} canExpose />);
    const group = screen.getByRole("region", { name: "Not managed by Solopg" });
    expect(within(group).getByText("legacy")).toBeInTheDocument();
    expect(within(group).queryByRole("button")).not.toBeInTheDocument();
    expect(group).toHaveTextContent("Run solopg adopt legacy on the server to manage it here.");
  });

  it("hides solopg and meta", () => {
    render(<DatabaseList databases={databases} canExpose />);
    const group = screen.getByRole("region", { name: "Not managed by Solopg" });
    expect(within(group).queryByText("solopg")).not.toBeInTheDocument();
    expect(within(group).queryByText("meta")).not.toBeInTheDocument();
  });

  it("disables delete while a database has branches", async () => {
    render(<DatabaseList databases={databases} canExpose />);
    await openMenu("shop");
    expect(screen.getByRole("menuitem", { name: /Delete.*Delete its branches first/ })).toHaveAttribute("aria-disabled", "true");
    await userEvent.keyboard("{Escape}");
    await openMenu("blog");
    expect(screen.getByRole("menuitem", { name: "Delete" })).not.toHaveAttribute("aria-disabled");
  });

  it("disables expose without a public host", async () => {
    render(<DatabaseList databases={databases} canExpose={false} />);
    await openMenu("blog");
    expect(screen.getByRole("menuitem", { name: /Expose.*Set a public hostname in Settings first/ })).toHaveAttribute("aria-disabled", "true");
    await userEvent.keyboard("{Escape}");
    await openMenu("shop_staging");
    expect(screen.getByRole("menuitem", { name: "Make private" })).not.toHaveAttribute("aria-disabled");
  });

  it("opens no dialog when a blocked item is chosen", async () => {
    render(<DatabaseList databases={databases} canExpose={false} />);
    await openMenu("blog");
    const item = screen.getByRole("menuitem", { name: /Expose/ });
    item.focus();
    await userEvent.keyboard("{Enter}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("menu")).toBeInTheDocument();
  });

  it("opens the dialog of an enabled item after the menu closes", async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <DatabaseList databases={databases} canExpose />
      </QueryClientProvider>,
    );
    await openMenu("shop_staging");
    await userEvent.click(screen.getByRole("menuitem", { name: "Refresh from shop" }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it("opens the rotate password dialog from the menu", async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <DatabaseList databases={databases} canExpose />
      </QueryClientProvider>,
    );
    await openMenu("shop");
    await userEvent.click(screen.getByRole("menuitem", { name: "Rotate password" }));
    expect(await screen.findByRole("dialog", { name: /Rotate/ })).toBeInTheDocument();
  });

  it("links every database and branch to its explorer", () => {
    render(<DatabaseList databases={databases} canExpose />);
    expect(screen.getByRole("link", { name: "Open shop" })).toHaveAttribute("href", "/databases/shop/tables");
    expect(screen.getByRole("link", { name: "Open shop_staging" })).toHaveAttribute("href", "/databases/shop_staging/tables");
    expect(screen.queryByRole("link", { name: "Open legacy" })).not.toBeInTheDocument();
  });

  it("shows an empty state", () => {
    render(<DatabaseList databases={[]} canExpose />);
    expect(screen.getByText("No databases yet")).toBeInTheDocument();
  });
});
