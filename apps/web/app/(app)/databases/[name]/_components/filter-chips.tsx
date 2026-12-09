import { XIcon } from "lucide-react";
import { FILTER_LABELS, describeFilter, needsValue, type Filter } from "../_lib/filters";

type Props = { filters: Filter[]; onRemove: (index: number) => void };

export function FilterChips({ filters, onRemove }: Props) {
  return (
    <ul aria-label="Active filters" className="flex flex-wrap items-center gap-1.5">
      {filters.map((filter, index) => (
        <li key={index} className="flex items-center gap-1 rounded-md border bg-muted py-0.5 pr-0.5 pl-2 text-xs">
          <span className="font-mono">{filter.column}</span>
          <span className="text-muted-foreground">{FILTER_LABELS[filter.op]}</span>
          {needsValue(filter.op) && <span className="font-mono">{filter.value}</span>}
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
