import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Cell, Column } from "../_lib/types";
import { DataGrid } from "./data-grid";

const columns: Column[] = [
  { name: "id", type: "integer" },
  { name: "name", type: "text" },
  { name: "meta", type: "jsonb" },
];
const rows: Cell[][] = [
  ["1", "Ada", '{"a":1,"b":[2]}'],
  ["2", null, null],
];

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(800);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(400);
});

afterEach(() => vi.restoreAllMocks());

it("shows headers with their types and NULL cells", async () => {
  render(<DataGrid columns={columns} rows={rows} ariaLabel="Rows" />);
  expect(screen.getByRole("columnheader", { name: /id/ })).toHaveTextContent("integer");
  expect(screen.getByRole("columnheader", { name: /meta/ })).toHaveTextContent("jsonb");
  expect(await screen.findAllByText("NULL")).toHaveLength(2);
  expect(screen.getByText("Ada")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /name/ })).not.toBeInTheDocument();
});

it("sorts from the header and marks the sorted column", async () => {
  const onSort = vi.fn();
  render(<DataGrid columns={columns} rows={rows} sort={{ column: "name", dir: "desc" }} onSort={onSort} ariaLabel="Rows" />);
  expect(screen.getByRole("columnheader", { name: /name/ })).toHaveAttribute("aria-sort", "descending");
  await userEvent.click(screen.getByRole("button", { name: /id/ }));
  expect(onSort).toHaveBeenCalledWith("id");
});

it("opens the viewer with pretty-printed JSON and closes it with Escape", async () => {
  render(<DataGrid columns={columns} rows={rows} ariaLabel="Rows" />);
  await userEvent.click(await screen.findByText('{"a":1,"b":[2]}'));
  const viewer = screen.getByRole("complementary", { name: "Value of meta" });
  expect(viewer).toHaveTextContent("jsonb");
  expect(viewer.querySelector("pre")?.textContent).toBe(JSON.stringify({ a: 1, b: [2] }, null, 2));
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
  expect(screen.getByRole("grid", { name: "Rows" })).toHaveFocus();
});

it("moves the selection with the arrow keys and opens the viewer with Enter", async () => {
  render(<DataGrid columns={columns} rows={rows} ariaLabel="Rows" />);
  await screen.findByText("Ada");
  screen.getByRole("grid", { name: "Rows" }).focus();
  await userEvent.keyboard("{ArrowDown}{ArrowDown}{ArrowRight}{Enter}");
  expect(screen.getByRole("complementary", { name: "Value of name" })).toHaveTextContent("NULL");
});

it("asks for more rows near the end and shows when it is loading", async () => {
  const onEndReached = vi.fn();
  render(<DataGrid columns={columns} rows={rows} onEndReached={onEndReached} loadingMore ariaLabel="Rows" />);
  await waitFor(() => expect(onEndReached).toHaveBeenCalled());
  expect(screen.getByRole("status")).toHaveTextContent("Loading more rows");
});

it("closes the viewer and clears the selection when the reset key changes", async () => {
  const { rerender } = render(<DataGrid columns={columns} rows={rows} resetKey="a" ariaLabel="Rows" />);
  await userEvent.click(await screen.findByText("Ada"));
  expect(screen.getByRole("complementary", { name: "Value of name" })).toBeInTheDocument();
  rerender(<DataGrid columns={columns} rows={rows} resetKey="b" ariaLabel="Rows" />);
  expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
  expect(screen.getByRole("grid", { name: "Rows" })).not.toHaveAttribute("aria-activedescendant");
});

it("keeps the viewer open when more rows are appended", async () => {
  const { rerender } = render(<DataGrid columns={columns} rows={rows} resetKey="a" ariaLabel="Rows" />);
  await userEvent.click(await screen.findByText("Ada"));
  rerender(<DataGrid columns={columns} rows={[...rows, ["3", "Bo", null]]} resetKey="a" ariaLabel="Rows" />);
  expect(screen.getByRole("complementary", { name: "Value of name" })).toBeInTheDocument();
});

it("reports an unknown row count while more pages exist", () => {
  const { rerender } = render(<DataGrid columns={columns} rows={rows} hasMore ariaLabel="Rows" />);
  expect(screen.getByRole("grid")).toHaveAttribute("aria-rowcount", "-1");
  rerender(<DataGrid columns={columns} rows={rows} ariaLabel="Rows" />);
  expect(screen.getByRole("grid")).toHaveAttribute("aria-rowcount", "3");
});

it("shows JSON text without altering numbers", async () => {
  render(<DataGrid columns={columns} rows={[["1", "x", '{"id": 12345678901234567890, "p": 1.10}']]} ariaLabel="Rows" />);
  await userEvent.click(await screen.findByText(/12345678901234567890/));
  expect(screen.getByRole("complementary").querySelector("pre")?.textContent).toBe(
    '{\n  "id": 12345678901234567890,\n  "p": 1.10\n}',
  );
});
