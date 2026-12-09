"use client";

import { createColumnHelper, createSortedRowModel, rowSortingFeature, sortFn_basic, tableFeatures, useTable } from "@tanstack/react-table";
import { ArrowDownIcon, ArrowUpDownIcon, ArrowUpIcon } from "lucide-react";
import type { SlowQuery } from "../_lib/types";

const features = tableFeatures({ rowSortingFeature, sortedRowModel: createSortedRowModel(), sortFns: { basic: sortFn_basic } });
const helper = createColumnHelper<typeof features, SlowQuery>();
const columns = helper.columns([
  helper.accessor("query", { header: "Query", enableSorting: false }),
  helper.accessor("calls", { header: "Calls" }),
  helper.accessor("meanMs", { header: "Mean (ms)" }),
  helper.accessor("totalMs", { header: "Total (ms)" }),
]);

const number = (value: number) => value.toLocaleString("en-US", { maximumFractionDigits: 1 });

export function SlowQueries({ queries }: { queries: SlowQuery[] }) {
  const table = useTable(
    {
      features,
      columns,
      data: queries,
    },
    (state) => ({ sorting: state.sorting }),
  );
  if (queries.length === 0) return <p className="rounded-lg border bg-card p-4 text-sm text-muted-foreground">No queries recorded yet.</p>;
  return (
    <div className="overflow-x-auto rounded-lg border bg-card">
      <table className="w-full text-sm">
        <caption className="sr-only">Slowest queries by total time</caption>
        <thead>
          <tr className="border-b text-left">
            {table.getHeaderGroups()[0].headers.map(({ column }) => {
              const sorted = column.getIsSorted();
              const Icon = sorted === "asc" ? ArrowUpIcon : sorted === "desc" ? ArrowDownIcon : ArrowUpDownIcon;
              const label = String(column.columnDef.header);
              return column.id === "query" ? (
                <th key={column.id} scope="col" className="px-3 py-2 text-xs font-medium">
                  {label}
                </th>
              ) : (
                <th
                  key={column.id}
                  scope="col"
                  aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : "none"}
                  className="w-32"
                >
                  <button
                    type="button"
                    onClick={column.getToggleSortingHandler()}
                    className="flex w-full items-center justify-end gap-1.5 px-3 py-2 text-xs font-medium outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                  >
                    {label}
                    <Icon className="size-3.5 text-muted-foreground" aria-hidden />
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="divide-y">
          {table.getRowModel().rows.map((row) => (
            <tr key={row.id}>
              <td className="max-w-0 px-3 py-2">
                <code className="block truncate font-mono text-xs" title={row.original.query}>
                  {row.original.query}
                </code>
              </td>
              <td className="px-3 py-2 text-right tabular-nums">{number(row.original.calls)}</td>
              <td className="px-3 py-2 text-right tabular-nums">{number(row.original.meanMs)}</td>
              <td className="px-3 py-2 text-right tabular-nums">{number(row.original.totalMs)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
