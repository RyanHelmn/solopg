export function ResultsEmpty() {
  return (
    <div className="flex h-full items-center justify-center p-6 text-center">
      <div className="grid gap-1 text-sm text-muted-foreground">
        <p>
          Write a query and press <kbd className="rounded border bg-muted px-1.5 py-0.5 font-sans text-xs">⌘/Ctrl ↵</kbd> to run it.
        </p>
        <p className="text-xs">Each run is one transaction as this database&apos;s own user. A statement is stopped after 30 seconds, and a whole run after 35.</p>
      </div>
    </div>
  );
}
