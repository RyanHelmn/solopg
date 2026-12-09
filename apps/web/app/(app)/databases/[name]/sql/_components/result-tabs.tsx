"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { resultLabel } from "../_lib/results";
import type { StatementResult } from "../_lib/types";
import { ResultView } from "./result-view";

export function ResultTabs({ results, durationMs }: { results: StatementResult[]; durationMs: number }) {
  if (results.length === 1) return <ResultView result={results[0]} durationMs={durationMs} />;
  return (
    <Tabs defaultValue="0" className="h-full min-h-0 grid-rows-[auto_minmax(0,1fr)] gap-0">
      <TabsList className="w-full justify-start overflow-x-auto rounded-none border-b bg-transparent px-2 py-1">
        {results.map((result, index) => (
          <TabsTrigger key={index} value={String(index)} className="text-xs">
            {resultLabel(result)}
          </TabsTrigger>
        ))}
      </TabsList>
      {results.map((result, index) => (
        <TabsContent key={index} value={String(index)} className="min-h-0">
          <ResultView result={result} durationMs={durationMs} />
        </TabsContent>
      ))}
    </Tabs>
  );
}
