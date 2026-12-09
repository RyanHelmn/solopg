const LABEL_GAP = 6;
const LABEL_PADDING = 24;

export function fittedWidth(grid: Element, colIndex: number) {
  const label = grid.querySelector(`[role=columnheader][aria-colindex="${colIndex}"] [data-label]`);
  const parts = [...(label?.children ?? [])].map((part) => Math.max(part.scrollWidth, part.getBoundingClientRect().width));
  const header = parts.reduce((sum, part) => sum + part, 0) + LABEL_GAP * Math.max(parts.length - 1, 0) + LABEL_PADDING;
  const cells = grid.querySelectorAll(`[role=gridcell][aria-colindex="${colIndex}"] [data-value]`);
  return Math.ceil(Math.max(header, ...[...cells].map((cell) => cell.scrollWidth))) + 1;
}
