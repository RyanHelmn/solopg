import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { GridEdit } from "../_lib/grid";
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

function editing(overrides: Partial<GridEdit> = {}): GridEdit {
  return {
    meta: rows.map((_, index) => ({ id: `r${index}`, kind: "existing", dirty: [false, false, false] })),
    nullable: [false, true, true],
    ticked: [],
    onCommit: vi.fn(),
    onTick: vi.fn(),
    onTickAll: vi.fn(),
    ...overrides,
  };
}

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(800);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(400);
});

afterEach(() => vi.restoreAllMocks());

it("shows headers with their types and NULL cells, and no gutter when read-only", async () => {
  render(<DataGrid columns={columns} rows={rows} ariaLabel="Rows" />);
  expect(screen.getByRole("columnheader", { name: /id/ })).toHaveTextContent("integer");
  expect(screen.getByRole("columnheader", { name: /meta/ })).toHaveTextContent("jsonb");
  expect(await screen.findAllByText("NULL")).toHaveLength(2);
  expect(screen.getByText("Ada")).toBeInTheDocument();
  expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  expect(screen.getByRole("grid")).toHaveAttribute("aria-colcount", "3");
});

it("sorts from the header and marks the sorted column", async () => {
  const onSort = vi.fn();
  render(<DataGrid columns={columns} rows={rows} sort={{ column: "name", dir: "desc" }} onSort={onSort} ariaLabel="Rows" />);
  expect(screen.getByRole("columnheader", { name: /name/ })).toHaveAttribute("aria-sort", "descending");
  await userEvent.click(screen.getByRole("button", { name: /id/ }));
  expect(onSort).toHaveBeenCalledWith("id");
});

it("selects a cell with one click and offers the full value only for JSON or long values", async () => {
  render(<DataGrid columns={columns} rows={[["1", "Ada", '{"a":1}'], ["2", "x".repeat(80), null]]} ariaLabel="Rows" />);
  await userEvent.click(await screen.findByText("Ada"));
  expect(screen.getByRole("gridcell", { name: "Ada" })).toHaveAttribute("aria-selected", "true");
  expect(screen.queryByRole("button", { name: /Expand value/ })).not.toBeInTheDocument();
  await userEvent.click(screen.getByText('{"a":1}'));
  expect(screen.getByRole("button", { name: "Expand value of meta" })).toBeInTheDocument();
  await userEvent.click(screen.getByText("x".repeat(80)));
  expect(screen.getByRole("button", { name: "Expand value of name" })).toBeInTheDocument();
});

it("opens a popover with pretty-printed JSON in mono and closes it with Escape", async () => {
  render(<DataGrid columns={columns} rows={rows} ariaLabel="Rows" />);
  await userEvent.click(await screen.findByText('{"a":1,"b":[2]}'));
  await userEvent.click(screen.getByRole("button", { name: "Expand value of meta" }));
  const value = await screen.findByLabelText("Value of meta");
  expect(value.textContent).toBe(JSON.stringify({ a: 1, b: [2] }, null, 2));
  expect(value).toHaveClass("font-mono");
  expect(screen.getByRole("button", { name: /Copy/ })).toBeInTheDocument();
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByLabelText("Value of meta")).not.toBeInTheDocument();
  expect(screen.getByRole("grid", { name: "Rows" })).toHaveFocus();
});

it("shows long text in the sans font", async () => {
  const long = "word ".repeat(40).trim();
  render(<DataGrid columns={columns} rows={[["1", long, null]]} ariaLabel="Rows" />);
  await userEvent.click(await screen.findByText(long));
  await userEvent.click(screen.getByRole("button", { name: "Expand value of name" }));
  const value = await screen.findByLabelText("Value of name");
  expect(value).toHaveClass("font-sans");
  expect(value).not.toHaveClass("font-mono");
});

it("moves the selection with the arrow keys and opens the popover with Space", async () => {
  render(<DataGrid columns={columns} rows={rows} ariaLabel="Rows" />);
  await screen.findByText("Ada");
  screen.getByRole("grid", { name: "Rows" }).focus();
  await userEvent.keyboard("{ArrowDown}{ArrowRight}{ArrowRight}");
  expect(screen.getByRole("gridcell", { name: /"a":1/ })).toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard(" ");
  expect(await screen.findByLabelText("Value of meta")).toBeInTheDocument();
});

it("keeps keyboard handling off the header buttons", async () => {
  const onSort = vi.fn();
  render(<DataGrid columns={columns} rows={rows} onSort={onSort} ariaLabel="Rows" />);
  screen.getByRole("button", { name: /id/ }).focus();
  await userEvent.keyboard("{Enter}");
  expect(onSort).toHaveBeenCalledWith("id");
});

it("does not edit when read-only", async () => {
  render(<DataGrid columns={columns} rows={rows} ariaLabel="Rows" />);
  await userEvent.dblClick(await screen.findByText("Ada"));
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  screen.getByRole("grid", { name: "Rows" }).focus();
  await userEvent.keyboard("{ArrowDown}{Enter}x");
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
});

it("closes the popover and clears the selection when the reset key changes", async () => {
  const { rerender } = render(<DataGrid columns={columns} rows={rows} resetKey="a" ariaLabel="Rows" />);
  await userEvent.click(await screen.findByText('{"a":1,"b":[2]}'));
  await userEvent.click(screen.getByRole("button", { name: "Expand value of meta" }));
  expect(await screen.findByLabelText("Value of meta")).toBeInTheDocument();
  rerender(<DataGrid columns={columns} rows={rows} resetKey="b" ariaLabel="Rows" />);
  expect(screen.queryByLabelText("Value of meta")).not.toBeInTheDocument();
  expect(screen.getByRole("grid", { name: "Rows" })).not.toHaveAttribute("aria-activedescendant");
});

it("keeps the selection when the rows change under the same reset key", async () => {
  const { rerender } = render(<DataGrid columns={columns} rows={rows} resetKey="a" ariaLabel="Rows" />);
  await userEvent.click(await screen.findByText("Ada"));
  rerender(<DataGrid columns={columns} rows={[...rows, ["3", "Bo", null]]} resetKey="a" ariaLabel="Rows" />);
  expect(screen.getByRole("gridcell", { name: "Ada" })).toHaveAttribute("aria-selected", "true");
});

it("shows JSON text without altering numbers", async () => {
  render(<DataGrid columns={columns} rows={[["1", "x", '{"id": 12345678901234567890, "p": 1.10}']]} ariaLabel="Rows" />);
  await userEvent.click(await screen.findByText(/12345678901234567890/));
  await userEvent.click(screen.getByRole("button", { name: "Expand value of meta" }));
  expect((await screen.findByLabelText("Value of meta")).textContent).toBe('{\n  "id": 12345678901234567890,\n  "p": 1.10\n}');
});

it("shows a checkbox column when editable and ticks rows from it", async () => {
  const edit = editing();
  render(<DataGrid columns={columns} rows={rows} edit={edit} ariaLabel="Rows" />);
  expect(screen.getByRole("grid")).toHaveAttribute("aria-colcount", "4");
  await userEvent.click(screen.getByRole("checkbox", { name: "Select row 2" }));
  expect(edit.onTick).toHaveBeenCalledWith("r1", true);
  await userEvent.click(screen.getByRole("checkbox", { name: "Select all rows" }));
  expect(edit.onTickAll).toHaveBeenCalledWith(true);
});

it("edits a cell in place on double-click and commits with Enter", async () => {
  const edit = editing();
  render(<DataGrid columns={columns} rows={rows} edit={edit} ariaLabel="Rows" />);
  await userEvent.dblClick(await screen.findByText("Ada"));
  const input = screen.getByRole("textbox", { name: "Edit name" });
  expect(input).toHaveValue("Ada");
  await userEvent.clear(input);
  await userEvent.type(input, "Grace{Enter}");
  expect(edit.onCommit).toHaveBeenCalledWith(0, 1, "Grace");
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  expect(screen.getByRole("grid", { name: "Rows" })).toHaveFocus();
});

it("cancels with Escape and does not commit an unchanged value on blur", async () => {
  const edit = editing();
  render(<DataGrid columns={columns} rows={rows} edit={edit} ariaLabel="Rows" />);
  await userEvent.dblClick(await screen.findByText("Ada"));
  await userEvent.type(screen.getByRole("textbox"), "zzz{Escape}");
  expect(edit.onCommit).not.toHaveBeenCalled();
  await userEvent.dblClick(screen.getByText("Ada"));
  await userEvent.tab();
  expect(edit.onCommit).not.toHaveBeenCalled();
});

it("commits on blur when the text changed", async () => {
  const edit = editing();
  render(<DataGrid columns={columns} rows={rows} edit={edit} ariaLabel="Rows" />);
  await userEvent.dblClick(await screen.findByText("Ada"));
  await userEvent.type(screen.getByRole("textbox"), "!");
  await userEvent.click(screen.getByText("2"));
  expect(edit.onCommit).toHaveBeenCalledWith(0, 1, "Ada!");
});

it("starts editing from the keyboard with Enter or by typing", async () => {
  const edit = editing();
  render(<DataGrid columns={columns} rows={rows} edit={edit} ariaLabel="Rows" />);
  await screen.findByText("Ada");
  screen.getByRole("grid", { name: "Rows" }).focus();
  await userEvent.keyboard("{ArrowDown}{ArrowRight}{Enter}");
  expect(screen.getByRole("textbox", { name: "Edit name" })).toHaveValue("Ada");
  await userEvent.keyboard("{Escape}");
  await userEvent.keyboard("Q");
  expect(screen.getByRole("textbox", { name: "Edit name" })).toHaveValue("Q");
  await userEvent.keyboard("x{Enter}");
  expect(edit.onCommit).toHaveBeenCalledWith(0, 1, "Qx");
});

it("sets a nullable cell to NULL from the editor and offers no NULL control on other cells", async () => {
  const edit = editing();
  render(<DataGrid columns={columns} rows={rows} edit={edit} ariaLabel="Rows" />);
  await userEvent.dblClick(await screen.findByText("1"));
  expect(screen.queryByRole("button", { name: "Set to NULL" })).not.toBeInTheDocument();
  await userEvent.keyboard("{Escape}");
  await userEvent.dblClick(screen.getByText("Ada"));
  await userEvent.click(screen.getByRole("button", { name: "Set to NULL" }));
  expect(edit.onCommit).toHaveBeenCalledWith(0, 1, null);
});

it("does not edit deleted rows", async () => {
  const edit = editing({
    meta: [
      { id: "r0", kind: "deleted", dirty: [false, false, false] },
      { id: "r1", kind: "existing", dirty: [false, false, false] },
    ],
  });
  render(<DataGrid columns={columns} rows={rows} edit={edit} ariaLabel="Rows" />);
  await userEvent.dblClick(await screen.findByText("Ada"));
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  expect(screen.getByRole("checkbox", { name: "Select row 1" })).toBeDisabled();
});

it("shows DEFAULT on untouched cells of a new row", async () => {
  const edit = editing({
    meta: [
      { id: "n0", kind: "new", dirty: [false, true, false] },
      { id: "r1", kind: "existing", dirty: [false, false, false] },
    ],
  });
  render(<DataGrid columns={columns} rows={[[null, "typed", null], ...rows.slice(1)]} edit={edit} ariaLabel="Rows" />);
  expect(await screen.findAllByText("DEFAULT")).toHaveLength(2);
  expect(screen.getByText("typed")).toBeInTheDocument();
});

it("applies an edit made in the value popover", async () => {
  const edit = editing();
  render(<DataGrid columns={columns} rows={rows} edit={edit} ariaLabel="Rows" />);
  await userEvent.click(await screen.findByText('{"a":1,"b":[2]}'));
  await userEvent.click(screen.getByRole("button", { name: "Expand value of meta" }));
  const area = await screen.findByRole("textbox", { name: "Value of meta" });
  expect(area).toHaveClass("font-mono");
  await userEvent.clear(area);
  await userEvent.type(area, "[[1]");
  await userEvent.click(screen.getByRole("button", { name: "Apply" }));
  expect(edit.onCommit).toHaveBeenCalledWith(0, 2, "[1]");
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
});

it("leaves the value alone when the popover is cancelled", async () => {
  const edit = editing();
  render(<DataGrid columns={columns} rows={rows} edit={edit} ariaLabel="Rows" />);
  await userEvent.click(await screen.findByText('{"a":1,"b":[2]}'));
  await userEvent.click(screen.getByRole("button", { name: "Expand value of meta" }));
  await userEvent.type(await screen.findByRole("textbox", { name: "Value of meta" }), "x");
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(edit.onCommit).not.toHaveBeenCalled();
});
