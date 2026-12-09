import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { SettingsNav } from "./settings-nav";

const pathname = vi.fn<() => string>();
vi.mock("next/navigation", () => ({ usePathname: () => pathname() }));

it("marks the link for the current page", () => {
  pathname.mockReturnValue("/settings/alerts");
  render(<SettingsNav />);
  expect(screen.getByRole("link", { name: "Alerts" })).toHaveAttribute("aria-current", "page");
  expect(screen.getByRole("link", { name: "General" })).not.toHaveAttribute("aria-current");
  expect(screen.getByRole("link", { name: "Updates" })).not.toHaveAttribute("aria-current");
});

it("marks General on /settings", () => {
  pathname.mockReturnValue("/settings");
  render(<SettingsNav />);
  expect(screen.getByRole("link", { name: "General" })).toHaveAttribute("aria-current", "page");
});
