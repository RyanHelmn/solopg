import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { RotatePasswordDialog } from "./rotate-password-dialog";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
afterEach(() => vi.unstubAllGlobals());

const urls = {
  databaseUrl: "postgres://app:newsecret@10.0.0.1:6432/shop",
  directUrl: "postgres://app:newsecret@10.0.0.1:5432/shop",
};

it("needs the typed name, then shows the new connection strings", async () => {
  const user = userEvent.setup();
  const fetchMock = vi.fn<typeof fetch>(async (input) =>
    String(input).endsWith("/password") ? new Response(JSON.stringify(urls)) : new Response(JSON.stringify({})),
  );
  vi.stubGlobal("fetch", fetchMock);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RotatePasswordDialog name="shop" exposed={false} onClose={vi.fn()} />
    </QueryClientProvider>,
  );
  expect(screen.getByText(/The old password stops working immediately/)).toBeInTheDocument();
  const submit = screen.getByRole("button", { name: "Rotate password" });
  expect(submit).toBeDisabled();

  await user.type(screen.getByLabelText(/to confirm/i), "shop");
  await user.click(submit);

  expect(fetchMock).toHaveBeenCalledWith("/api/databases/shop/password", expect.objectContaining({ method: "POST" }));
  expect(await screen.findByText("New password for shop")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Reveal" }));
  expect(screen.getByText((_, el) => el?.tagName === "CODE" && el.textContent === `DATABASE_URL="${urls.databaseUrl}"\nDIRECT_URL="${urls.directUrl}"`)).toBeInTheDocument();
});
