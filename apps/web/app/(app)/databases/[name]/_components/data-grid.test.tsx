import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { GridEdit } from "../_lib/grid";
import type { Cell, Column } from "../_lib/types";
import { DataGrid } from "./data-grid";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock("./json-editor", () => ({
  JsonEditor: ({ value, readOnly, ariaLabel, onChange }: { value: string; readOnly: boolean; ariaLabel: string; onChange?: (text: string) => void }) => (
    <textarea aria-label={ariaLabel} readOnly={readOnly} value={value} onChange={(event) => onChange?.(event.target.value)} className="font-mono" />
  ),
}));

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
    locked: false,
    meta: rows.map((_, index) => ({ id: `r${index}`, kind: "existing", dirty: [false, false, false] })),
    nullable: [false, true, true],
    readOnly: [false, false, false],
    options: [null, null, null],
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

function mockTruncation() {
  vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockImplementation(function (this: HTMLElement) {
    return (this.textContent?.length ?? 0) > 50 ? 1000 : 0;
  });
}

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

it("selects a cell with one click and offers the full value only for JSON or truncated values", async () => {
  mockTruncation();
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
  expect(value).toHaveValue(JSON.stringify({ a: 1, b: [2] }, null, 2));
  expect(value).toHaveClass("font-mono");
  expect(screen.getByRole("button", { name: /Copy/ })).toBeInTheDocument();
  expect(value).toHaveAttribute("readonly");
  expect(screen.queryByRole("button", { name: "Apply" })).not.toBeInTheDocument();
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByLabelText("Value of meta")).not.toBeInTheDocument();
  expect(screen.getByRole("grid", { name: "Rows" })).toHaveFocus();
});

it("shows long text in the sans font", async () => {
  mockTruncation();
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
  expect(await screen.findByLabelText("Value of meta")).toHaveValue('{\n  "id": 12345678901234567890,\n  "p": 1.10\n}');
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

it("opens the popover editor for a jsonb cell on double-click, not an inline input", async () => {
  const edit = editing();
  render(<DataGrid columns={columns} rows={rows} edit={edit} ariaLabel="Rows" />);
  await userEvent.dblClick(await screen.findByText('{"a":1,"b":[2]}'));
  expect(await screen.findByRole("textbox", { name: "Value of meta" })).toBeInTheDocument();
  expect(screen.queryByRole("textbox", { name: "Edit meta" })).not.toBeInTheDocument();
});

it("blocks Apply on invalid JSON and says why, then formats and applies valid JSON", async () => {
  const edit = editing();
  render(<DataGrid columns={columns} rows={rows} edit={edit} ariaLabel="Rows" />);
  await userEvent.dblClick(await screen.findByText('{"a":1,"b":[2]}'));
  const area = await screen.findByRole("textbox", { name: "Value of meta" });
  await userEvent.clear(area);
  await userEvent.type(area, "[[1,");
  expect(screen.getByRole("button", { name: "Apply" })).toBeDisabled();
  expect(document.querySelector("p.text-destructive")).toHaveTextContent(/JSON|Unexpected|end/i);
  await userEvent.clear(area);
  await userEvent.type(area, '{{"a":1}');
  expect(screen.getByRole("button", { name: "Apply" })).toBeEnabled();
  await userEvent.click(screen.getByRole("button", { name: "Format" }));
  expect(area).toHaveValue('{\n  "a": 1\n}');
  await userEvent.click(screen.getByRole("button", { name: "Apply" }));
  expect(edit.onCommit).toHaveBeenCalledWith(0, 2, '{\n  "a": 1\n}');
});

it("stages nothing when the popover editor is cancelled or closed with Escape", async () => {
  const edit = editing();
  render(<DataGrid columns={columns} rows={rows} edit={edit} ariaLabel="Rows" />);
  await userEvent.dblClick(await screen.findByText('{"a":1,"b":[2]}'));
  await userEvent.type(await screen.findByRole("textbox", { name: "Value of meta" }), "x");
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("textbox", { name: "Value of meta" })).not.toBeInTheDocument();
  await userEvent.dblClick(screen.getByText('{"a":1,"b":[2]}'));
  await userEvent.click(await screen.findByRole("button", { name: "Cancel" }));
  expect(edit.onCommit).not.toHaveBeenCalled();
});

it("does not stage an untouched JSON value on Apply", async () => {
  const edit = editing();
  render(<DataGrid columns={columns} rows={rows} edit={edit} ariaLabel="Rows" />);
  await userEvent.dblClick(await screen.findByText('{"a":1,"b":[2]}'));
  await userEvent.click(await screen.findByRole("button", { name: "Apply" }));
  expect(edit.onCommit).not.toHaveBeenCalled();
});

it("sets NULL from the popover editor", async () => {
  const edit = editing();
  render(<DataGrid columns={columns} rows={rows} edit={edit} ariaLabel="Rows" />);
  await userEvent.dblClick(await screen.findByText('{"a":1,"b":[2]}'));
  await userEvent.click(await screen.findByRole("button", { name: "NULL" }));
  await userEvent.click(screen.getByRole("button", { name: "Apply" }));
  expect(edit.onCommit).toHaveBeenCalledWith(0, 2, null);
});

it("opens a textarea editor for multi-line text and keeps its newlines", async () => {
  const edit = editing();
  render(<DataGrid columns={columns} rows={[["1", "line one\nline two", null]]} edit={editing({ ...edit, meta: edit.meta.slice(0, 1) })} ariaLabel="Rows" />);
  await userEvent.dblClick(await screen.findByText(/line one/));
  const area = await screen.findByRole("textbox", { name: "Value of name" });
  expect(area.tagName).toBe("TEXTAREA");
  expect(area).toHaveValue("line one\nline two");
  expect(area).not.toHaveClass("font-mono");
  await userEvent.type(area, "!");
  await userEvent.keyboard("{Control>}{Enter}{/Control}");
  expect(edit.onCommit).toHaveBeenCalledWith(0, 1, "line one\nline two!");
});

it("opens the popover instead of an inline input for text too long for the cell", async () => {
  mockTruncation();
  const edit = editing();
  const long = "word ".repeat(40).trim();
  render(<DataGrid columns={columns} rows={[["1", long, null]]} edit={editing({ ...edit, meta: edit.meta.slice(0, 1) })} ariaLabel="Rows" />);
  await userEvent.click(await screen.findByText(long));
  await userEvent.keyboard("{Enter}");
  expect(screen.queryByRole("textbox", { name: "Edit name" })).not.toBeInTheDocument();
  expect(await screen.findByRole("textbox", { name: "Value of name" })).toHaveValue(long);
});

it("opens the popover without replacing the value when typing on a JSON cell", async () => {
  const edit = editing();
  render(<DataGrid columns={columns} rows={rows} edit={edit} ariaLabel="Rows" />);
  await screen.findByText("Ada");
  screen.getByRole("grid", { name: "Rows" }).focus();
  await userEvent.keyboard("{ArrowDown}{ArrowRight}{ArrowRight}x");
  expect(await screen.findByRole("textbox", { name: "Value of meta" })).toHaveValue(JSON.stringify({ a: 1, b: [2] }, null, 2));
  expect(edit.onCommit).not.toHaveBeenCalled();
});

it("lets a NULL cell be set to empty text", async () => {
  const edit = editing();
  render(<DataGrid columns={columns} rows={rows} edit={edit} ariaLabel="Rows" />);
  await userEvent.dblClick((await screen.findAllByText("NULL"))[0]);
  await userEvent.keyboard("a{Backspace}{Enter}");
  expect(edit.onCommit).toHaveBeenCalledWith(1, 1, "");
});

it("does not stage a NULL cell that was only opened", async () => {
  const edit = editing();
  render(<DataGrid columns={columns} rows={rows} edit={edit} ariaLabel="Rows" />);
  await userEvent.dblClick((await screen.findAllByText("NULL"))[0]);
  await userEvent.keyboard("{Enter}");
  expect(edit.onCommit).not.toHaveBeenCalled();
});

it("keeps the selection on the same row when a row is added above it", async () => {
  const edit = editing();
  const { rerender } = render(<DataGrid columns={columns} rows={rows} edit={edit} ariaLabel="Rows" />);
  await userEvent.click(await screen.findByText("Ada"));
  const added = editing({
    meta: [{ id: "n0", kind: "new", dirty: [false, false, false] }, ...edit.meta],
  });
  rerender(<DataGrid columns={columns} rows={[[null, null, null], ...rows]} edit={added} ariaLabel="Rows" />);
  expect(screen.getByRole("gridcell", { name: "Ada" })).toHaveAttribute("aria-selected", "true");
});

const dateColumns: Column[] = [
  { name: "d", type: "date" },
  { name: "ts", type: "timestamp with time zone" },
  { name: "t", type: "time without time zone" },
];
const dateRows: Cell[][] = [["2026-12-09", "2026-12-09 10:30:05.412732+00", "10:00:00"]];

it("offers a native picker only for date and timestamp columns and keeps the text for review", async () => {
  const showPicker = vi.fn();
  HTMLInputElement.prototype.showPicker = showPicker;
  const edit = editing({
    meta: [{ id: "r0", kind: "existing", dirty: [false, false, false] }],
    nullable: [true, true, true],
  });
  render(<DataGrid columns={dateColumns} rows={dateRows} edit={edit} ariaLabel="Rows" />);
  await userEvent.dblClick(await screen.findByText("2026-12-09"));
  await userEvent.click(screen.getByRole("button", { name: "Pick a date" }));
  expect(showPicker).toHaveBeenCalled();
  fireEvent.change(document.querySelector('input[type="date"]')!, { target: { value: "2027-01-02" } });
  expect(screen.getByRole("textbox", { name: "Edit d" })).toHaveValue("2027-01-02");
  expect(edit.onCommit).not.toHaveBeenCalled();
  await userEvent.keyboard("{Enter}");
  expect(edit.onCommit).toHaveBeenCalledWith(0, 0, "2027-01-02");

  await userEvent.dblClick(screen.getByText("2026-12-09 10:30:05.412732+00"));
  fireEvent.change(document.querySelector('input[type="datetime-local"]')!, { target: { value: "2027-01-02T03:04:05" } });
  expect(screen.getByRole("textbox", { name: "Edit ts" })).toHaveValue("2027-01-02 03:04:05.412732+00");
  expect(edit.onCommit).toHaveBeenCalledTimes(1);
  await userEvent.keyboard("{Escape}");

  await userEvent.dblClick(screen.getByText("10:00:00"));
  expect(screen.getByRole("textbox", { name: "Edit t" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Pick a date" })).not.toBeInTheDocument();
});

it("keeps the checkbox column but refuses editing and ticking while locked", async () => {
  const edit = editing({ locked: true });
  render(<DataGrid columns={columns} rows={rows} edit={edit} ariaLabel="Rows" />);
  expect(screen.getByRole("grid")).toHaveAttribute("aria-colcount", "4");
  expect(screen.getByRole("checkbox", { name: "Select all rows" })).toBeDisabled();
  expect(screen.getByRole("checkbox", { name: "Select row 1" })).toBeDisabled();
  await userEvent.dblClick(await screen.findByText("Ada"));
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  screen.getByRole("grid", { name: "Rows" }).focus();
  await userEvent.keyboard("{ArrowDown}{ArrowRight}{Enter}x");
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  expect(edit.onCommit).not.toHaveBeenCalled();
});

it("moves along the row with Tab, wraps to the next row and back with Shift+Tab", async () => {
  render(<DataGrid columns={columns} rows={rows} ariaLabel="Rows" />);
  await screen.findByText("Ada");
  const grid = screen.getByRole("grid", { name: "Rows" });
  grid.focus();
  await userEvent.keyboard("{ArrowDown}{Tab}{Tab}");
  expect(screen.getByRole("gridcell", { name: /"a":1/ })).toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{Tab}");
  expect(screen.getByRole("gridcell", { name: "2" })).toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
  expect(screen.getByRole("gridcell", { name: /"a":1/ })).toHaveAttribute("aria-selected", "true");
  expect(grid).toHaveFocus();
});

it("commits with Tab from the editor and opens the next cell for editing", async () => {
  const edit = editing();
  render(<DataGrid columns={columns} rows={rows} edit={edit} ariaLabel="Rows" />);
  await userEvent.dblClick(await screen.findByText("1"));
  await userEvent.type(screen.getByRole("textbox", { name: "Edit id" }), "0{Tab}");
  expect(edit.onCommit).toHaveBeenCalledWith(0, 0, "10");
  const input = screen.getByRole("textbox", { name: "Edit name" });
  expect(input).toHaveValue("Ada");
  expect(input).toHaveFocus();
  await userEvent.type(input, "{Shift>}{Tab}{/Shift}");
  expect(screen.getByRole("textbox", { name: "Edit id" })).toHaveFocus();
  expect(edit.onCommit).toHaveBeenCalledTimes(1);
});

it("selects rather than opens a JSON cell reached with Tab from the editor", async () => {
  const edit = editing();
  render(<DataGrid columns={columns} rows={rows} edit={edit} ariaLabel="Rows" />);
  await userEvent.dblClick(await screen.findByText("Ada"));
  await userEvent.type(screen.getByRole("textbox", { name: "Edit name" }), "{Tab}");
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  expect(screen.getByRole("gridcell", { name: /"a":1/ })).toHaveAttribute("aria-selected", "true");
  expect(screen.getByRole("grid", { name: "Rows" })).toHaveFocus();
});

it("refuses to edit read-only cells, new rows included, and skips them with Tab from the editor", async () => {
  const edit = editing({
    meta: [
      { id: "n0", kind: "new", dirty: [false, false, true] },
      { id: "r1", kind: "existing", dirty: [false, false, false] },
    ],
    readOnly: [true, false, false],
  });
  const cells: Cell[][] = [
    [null, null, "x"],
    ["2", "Bo", null],
  ];
  render(<DataGrid columns={[columns[0], columns[1], columns[1]]} rows={cells} edit={edit} ariaLabel="Rows" />);
  await userEvent.dblClick(await screen.findByText("2"));
  expect(screen.getAllByRole("img", { name: "Set by the database, not editable" })).toHaveLength(1);
  expect(screen.getByRole("columnheader", { name: /id/ })).toContainElement(screen.getByRole("img", { name: /not editable/ }));
  await userEvent.hover(screen.getByRole("img", { name: /not editable/ }));
  expect(await screen.findByRole("tooltip")).toHaveTextContent("The database fills in this column");
  await userEvent.click(screen.getByText("2"));
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  await userEvent.keyboard("{Enter}9");
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  await userEvent.dblClick(screen.getAllByText("DEFAULT")[0]);
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  await userEvent.dblClick(screen.getByText("x"));
  await userEvent.type(screen.getByRole("textbox", { name: "Edit name" }), "{Tab}");
  expect(screen.getByRole("textbox", { name: "Edit name" })).toHaveValue("Bo");
  await userEvent.type(screen.getByRole("textbox", { name: "Edit name" }), "{Shift>}{Tab}{/Shift}");
  expect(screen.getByRole("textbox", { name: "Edit name" })).toHaveValue("x");
});

it("fits a column to its header and visible values when its edge is double-clicked", async () => {
  vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockImplementation(function (this: HTMLElement) {
    return (this.textContent?.length ?? 0) * 10;
  });
  const wide: Cell[][] = [["1", "x".repeat(40), null]];
  const { container, rerender } = render(<DataGrid columns={columns} rows={rows} ariaLabel="Rows" />);
  await screen.findByText("Ada");
  const handles = () => container.querySelectorAll(".cursor-col-resize");
  await userEvent.dblClick(handles()[1]);
  expect(screen.getByRole("columnheader", { name: /name/ })).toHaveStyle({ width: "111px" });
  rerender(<DataGrid columns={columns} rows={wide} ariaLabel="Rows" />);
  await userEvent.dblClick(handles()[1]);
  expect(screen.getByRole("columnheader", { name: /name/ })).toHaveStyle({ width: "401px" });
});

it("keeps the editor open on a value the column type cannot hold and drops it on blur", async () => {
  const edit = editing();
  render(<DataGrid columns={columns} rows={rows} edit={edit} ariaLabel="Rows" />);
  await userEvent.dblClick(await screen.findByText("1"));
  const input = screen.getByRole("textbox", { name: "Edit id" });
  await userEvent.clear(input);
  await userEvent.type(input, "er{Enter}");
  expect(input).toBeInvalid();
  expect(screen.getByRole("alert")).toHaveTextContent("Enter a whole number");
  expect(toast.error).toHaveBeenCalledWith("Enter a whole number", { id: "cell-value" });
  await userEvent.type(input, "{Tab}");
  expect(input).toHaveFocus();
  await userEvent.type(input, "{Backspace}");
  expect(input).not.toBeInvalid();
  fireEvent.blur(input);
  expect(edit.onCommit).not.toHaveBeenCalled();
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  expect(screen.getByText("1")).toBeInTheDocument();
});

it("widens columns on load to fit their header and values, up to a cap, and never below the default", async () => {
  vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockImplementation(function (this: HTMLElement) {
    return (this.textContent?.length ?? 0) * 10;
  });
  const cells: Cell[][] = [["1", "x".repeat(30), "y".repeat(90)]];
  render(<DataGrid columns={[{ name: "a_rather_long_key", type: "integer" }, columns[1], columns[1]]} rows={cells} ariaLabel="Rows" />);
  await screen.findByText("1");
  const widths = screen.getAllByRole("columnheader").map((header) => header.style.width);
  expect(widths).toEqual(["271px", "301px", "400px"]);
});

const typed: Column[] = [
  { name: "plan", type: "plan" },
  { name: "active", type: "boolean" },
  { name: "name", type: "text" },
];
const typedEdit = (overrides: Partial<GridEdit> = {}) =>
  editing({
    nullable: [true, false, true],
    options: [
      [
        { value: "free", label: "free" },
        { value: "pro", label: "pro" },
      ],
      [
        { value: "t", label: "true" },
        { value: "f", label: "false" },
      ],
      null,
    ],
    ...overrides,
  });
const typedRows: Cell[][] = [
  ["free", "t", "Ada"],
  [null, "f", "Bo"],
];

it("shows booleans as true and false and edits enum and boolean cells with a dropdown that offers NULL only when allowed", async () => {
  const edit = typedEdit();
  render(<DataGrid columns={typed} rows={typedRows} edit={edit} ariaLabel="Rows" />);
  expect(await screen.findByText("true")).toBeInTheDocument();
  expect(screen.getByText("false")).toBeInTheDocument();
  await userEvent.dblClick(screen.getByText("free"));
  const plan = screen.getByRole("combobox", { name: "Edit plan" });
  expect(plan).toHaveValue("0");
  expect(within(plan).getAllByRole("option").map((option) => option.textContent)).toEqual(["free", "pro", "NULL"]);
  await userEvent.selectOptions(plan, "pro");
  expect(edit.onCommit).toHaveBeenCalledWith(0, 0, "pro");
  expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  await userEvent.dblClick(screen.getByText("free"));
  await userEvent.selectOptions(screen.getByRole("combobox", { name: "Edit plan" }), "NULL");
  expect(edit.onCommit).toHaveBeenLastCalledWith(0, 0, null);
  await userEvent.dblClick(screen.getByText("true"));
  const active = screen.getByRole("combobox", { name: "Edit active" });
  expect(within(active).getAllByRole("option").map((option) => option.textContent)).toEqual(["true", "false"]);
  await userEvent.selectOptions(active, "false");
  expect(edit.onCommit).toHaveBeenLastCalledWith(0, 1, "f");
});

it("stages nothing when a dropdown is left with Escape or Tab, and Tab carries on to the next cell", async () => {
  const edit = typedEdit();
  render(<DataGrid columns={typed} rows={typedRows} edit={edit} ariaLabel="Rows" />);
  await userEvent.dblClick(await screen.findByText("free"));
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  await userEvent.keyboard("{Enter}");
  expect(screen.getByRole("combobox", { name: "Edit plan" })).toHaveFocus();
  await userEvent.keyboard("{Tab}");
  expect(screen.getByRole("combobox", { name: "Edit active" })).toHaveFocus();
  await userEvent.keyboard("{Tab}");
  expect(screen.getByRole("textbox", { name: "Edit name" })).toHaveFocus();
  expect(edit.onCommit).not.toHaveBeenCalled();
});

it("offers a link on a selected foreign-key cell that has a value, and follows it", async () => {
  const onFollow = vi.fn();
  render(<DataGrid columns={columns} rows={rows} links={[false, true, false]} onFollow={onFollow} ariaLabel="Rows" />);
  await userEvent.click(await screen.findByText("1"));
  expect(screen.queryByRole("button", { name: /points to/ })).not.toBeInTheDocument();
  await userEvent.click(screen.getByText("Ada"));
  await userEvent.click(screen.getByRole("button", { name: "Open the row name points to" }));
  expect(onFollow).toHaveBeenCalledWith(1, "Ada");
  await userEvent.click(screen.getAllByText("NULL")[0]);
  expect(screen.queryByRole("button", { name: /points to/ })).not.toBeInTheDocument();
});

it("keeps the horizontal scroll position when the grid is rebuilt for a new sort", async () => {
  const { rerender } = render(<DataGrid columns={columns} rows={rows} resetKey="a" ariaLabel="Rows" />);
  await screen.findByText("Ada");
  const grid = screen.getByRole("grid", { name: "Rows" });
  grid.scrollLeft = 240;
  fireEvent.scroll(grid);
  rerender(<DataGrid columns={columns} rows={rows} resetKey="b" ariaLabel="Rows" />);
  const rebuilt = await screen.findByRole("grid", { name: "Rows" });
  expect(rebuilt).not.toBe(grid);
  await waitFor(() => expect(rebuilt.scrollLeft).toBe(240));
});
