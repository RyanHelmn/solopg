export function formatCompact(count: number) {
  if (count < 1000) return String(count);
  const [size, suffix] = count >= 1e9 ? [1e9, "B"] : count >= 1e6 ? [1e6, "M"] : [1e3, "k"];
  return `${Math.round((count / Number(size)) * 10) / 10}${suffix}`;
}

export function rowsStatus({ loaded, hasMore, estimate }: { loaded: number; hasMore: boolean; estimate: number | null }) {
  const count = loaded.toLocaleString("en-US");
  if (!hasMore) return loaded === 1 ? "1 row" : `All ${count} rows`;
  if (estimate === null || estimate < loaded) return `Showing ${count} rows`;
  return `Showing ${count} of about ${formatCompact(estimate)} rows`;
}
