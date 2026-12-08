import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TypeNameDialog } from "./type-name-dialog";

function setup(pending = false, onConfirm = vi.fn()) {
  render(
    <TypeNameDialog
      name="shop"
      title="Delete shop"
      description="Gone for good."
      submitLabel="Delete database"
      pending={pending}
      progress="Deleting shop."
      error={null}
      onConfirm={onConfirm}
      onClose={vi.fn()}
    />,
  );
  return onConfirm;
}

describe("TypeNameDialog", () => {
  it("keeps submit disabled until the exact name is typed", async () => {
    const user = userEvent.setup();
    const onConfirm = setup();
    const submit = screen.getByRole("button", { name: "Delete database" });
    expect(submit).toBeDisabled();

    await user.type(screen.getByLabelText(/to confirm/i), "sho");
    expect(submit).toBeDisabled();

    await user.type(screen.getByLabelText(/to confirm/i), "p");
    expect(submit).toBeEnabled();

    await user.click(submit);
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it("rejects a near miss", async () => {
    const user = userEvent.setup();
    setup();
    await user.type(screen.getByLabelText(/to confirm/i), "Shop");
    expect(screen.getByRole("button", { name: "Delete database" })).toBeDisabled();
  });

  it("disables submit while pending", () => {
    setup(true);
    expect(screen.getByRole("button", { name: "Delete database" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
  });
});
