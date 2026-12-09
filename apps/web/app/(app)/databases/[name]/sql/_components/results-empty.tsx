export function ResultsEmpty() {
  return (
    <div className="flex h-full items-center justify-center p-6 text-center">
      <p className="text-sm text-muted-foreground">
        Write a query and press <kbd className="rounded border bg-muted px-1.5 py-0.5 font-sans text-xs">⌘/Ctrl ↵</kbd> to run it.
        Results appear here.
      </p>
    </div>
  );
}
