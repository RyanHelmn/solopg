import { XIcon } from "lucide-react";
import { FILTER_LABELS, describeFilter, needsValue, type Filter } from "../_lib/filters";

type Props = { filters: Filter[]; onRemove: (index: number) => void };

function chipKeys(filters: Filter[]) {
  const seen = new Map<string, number>();
  return filters.map((filter) => {
    const base = JSON.stringify([filter.column, filter.op, filter.value ?? null]);
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return count === 0 ? base : `${base}#${count}`;
  });
}

export function FilterChips({ filters, onRemove }: Props) {
  const keys = chipKeys(filters);
  return (
    <ul aria-label="Active filters" className="flex flex-wrap items-center gap-1.5">
      {filters.map((filter, index) => (
        <li key={keys[index]} className="flex items-center gap-1 rounded-md border bg-muted py-0.5 pr-0.5 pl-2 text-[13px]">
          <span className="font-medium">{filter.column}</span>
          <span className="text-muted-foreground">{FILTER_LABELS[filter.op]}</span>
          {needsValue(filter.op) && <span>{filter.value}</span>}
          <button
            type="button"
            aria-label={`Remove filter ${describeFilter(filter)}`}
            onClick={() => onRemove(index)}
            className="rounded-sm p-0.5 text-muted-foreground outline-none hover:bg-background hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            <XIcon className="size-3" aria-hidden />
          </button>
        </li>
      ))}
    </ul>
  );
}
