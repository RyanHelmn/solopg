import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { PAGE_SIZES } from "../_lib/explorer-url";
import { rangeLabel } from "../_lib/format";
import type { RowsPage } from "../_lib/types";

type Props = {
  page: RowsPage | undefined;
  offset: number;
  limit: number;
  estimate: number | null;
  busy: boolean;
  onLimit: (limit: number) => void;
  onOffset: (offset: number) => void;
};

export function PagingControls({ page, offset, limit, estimate, busy, onLimit, onOffset }: Props) {
  return (
    <>
      {page && <span className="tabular-nums">{rangeLabel({ offset, count: page.rows.length, hasMore: page.hasMore, estimate })}</span>}
      <NativeSelect
        aria-label="Rows per page"
        value={limit}
        onChange={(event) => onLimit(Number(event.target.value))}
        className="h-7 w-auto border-0 bg-transparent px-1 text-[13px] hover:bg-muted"
      >
        {PAGE_SIZES.map((size) => (
          <option key={size} value={size}>
            {size} rows
          </option>
        ))}
      </NativeSelect>
      <Button
        type="button"
        variant="ghost"
        size="toolbar"
        aria-label="Previous page"
        title="Previous page"
        disabled={offset === 0 || busy}
        onClick={() => onOffset(Math.max(0, offset - limit))}
      >
        <ChevronLeftIcon aria-hidden />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="toolbar"
        aria-label="Next page"
        title="Next page"
        disabled={!page?.hasMore || busy}
        onClick={() => onOffset(offset + limit)}
      >
        <ChevronRightIcon aria-hidden />
      </Button>
    </>
  );
}
