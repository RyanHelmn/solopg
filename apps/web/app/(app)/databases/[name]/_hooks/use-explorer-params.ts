"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { parseLimit, parseOffset, toSearch, type ExplorerState } from "../_lib/explorer-url";
import { parseFilters } from "../_lib/filters";

export function useExplorerParams() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const params = useMemo<ExplorerState>(() => {
    const query = new URLSearchParams(search);
    const sort = query.get("sort");
    return {
      table: query.get("table"),
      sort: sort ? { column: sort, dir: query.get("dir") === "desc" ? "desc" : "asc" } : null,
      filters: parseFilters(query.get("filters")),
      limit: parseLimit(query.get("limit")),
      offset: parseOffset(query.get("offset")),
    };
  }, [search]);
  const navigate = (next: ExplorerState) => router.push(`${pathname}${toSearch(next)}`);
  return { params, navigate };
}
