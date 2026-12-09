export function formatCompact(count: number) {
  if (count < 1000) return String(count);
  const [size, suffix] = count >= 1e9 ? [1e9, "B"] : count >= 1e6 ? [1e6, "M"] : [1e3, "k"];
  return `${Math.round((count / Number(size)) * 10) / 10}${suffix}`;
}

export function rangeLabel({ offset, count, hasMore, estimate }: { offset: number; count: number; hasMore: boolean; estimate: number | null }) {
  if (count === 0) return "0 rows";
  const end = offset + count;
  const range = `${(offset + 1).toLocaleString("en-US")}–${end.toLocaleString("en-US")}`;
  return hasMore && estimate !== null && estimate > end ? `${range} of about ${formatCompact(estimate)}` : range;
}
