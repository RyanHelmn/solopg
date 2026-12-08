import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SignUpForm } from "./sign-up-form";

const fetchMock = vi.hoisted(() => {
  const mock = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", (...args: Parameters<typeof fetch>) => mock(...args));
  return mock;
});

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

afterEach(() => {
  fetchMock.mockReset();
});

async function fill() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SignUpForm />
    </QueryClientProvider>,
  );
  await userEvent.type(screen.getByLabelText("Name"), "Ann");
  await userEvent.type(screen.getByLabelText("Email"), "ann@example.test");
  await userEvent.type(screen.getByLabelText("Password"), "password123");
  await userEvent.type(screen.getByLabelText("Confirm password"), "password123");
}

describe("SignUpForm", () => {
  it("requires the setup code", async () => {
    await fill();
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByText("Enter the setup code.")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends the setup code as a header and shows the 403 message", async () => {
    const message = "The setup code is wrong. Run 'solopg setup-code' on the server to see it.";
    fetchMock.mockImplementation(async () => Response.json({ message }, { status: 403 }));
    await fill();
    await userEvent.type(screen.getByLabelText("Setup code"), "abc123");
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByText(message)).toBeInTheDocument();
    const [input, init] = fetchMock.mock.calls[0];
    const request = new Request(input, init);
    expect(request.headers.get("x-setup-code")).toBe("abc123");
    expect(await request.text()).not.toContain("abc123");
  });
});
