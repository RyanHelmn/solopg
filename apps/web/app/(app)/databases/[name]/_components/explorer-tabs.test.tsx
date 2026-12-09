import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { ExplorerTabs } from "./explorer-tabs";

it("links the overview tab and marks it current", () => {
  render(<ExplorerTabs name="shop" active="overview" />);
  const overview = screen.getByRole("link", { name: "Overview" });
  expect(overview).toHaveAttribute("href", "/databases/shop/overview");
  expect(overview).toHaveAttribute("aria-current", "page");
  expect(screen.getByRole("link", { name: "Tables" })).not.toHaveAttribute("aria-current");
});
