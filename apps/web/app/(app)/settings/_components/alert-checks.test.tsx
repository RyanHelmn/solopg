import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { AlertChecks } from "./alert-checks";

it("shows a failing check as a problem with its detail", () => {
  render(
    <AlertChecks
      checks={[
        { name: "disk", ok: true, detail: "41% used" },
        { name: "backup", ok: false, detail: "Last backup was 30 hours ago" },
      ]}
    />,
  );
  const rows = screen.getAllByRole("listitem");
  expect(rows[0]).toHaveTextContent("Disk space");
  expect(rows[0]).toHaveTextContent("OK");
  expect(rows[1]).toHaveTextContent("Last backup");
  expect(rows[1]).toHaveTextContent("Problem");
  expect(rows[1]).toHaveTextContent("Last backup was 30 hours ago");
});
