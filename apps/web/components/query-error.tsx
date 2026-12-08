"use client";

import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/error-state";

export function QueryError({ title, error, onRetry }: { title: string; error: Error; onRetry: () => void }) {
  return (
    <ErrorState title={title} message={error.message}>
      <div className="mt-2">
        <Button variant="outline" size="sm" onClick={onRetry}>
          Try again
        </Button>
      </div>
    </ErrorState>
  );
}
