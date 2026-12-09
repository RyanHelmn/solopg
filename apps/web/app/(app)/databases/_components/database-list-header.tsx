export function DatabaseListHeader() {
  return (
    <div aria-hidden className="flex items-center gap-4 border-b py-2 pr-3 pl-5 text-xs text-muted-foreground">
      <span className="flex-1">Name</span>
      <span className="hidden w-24 sm:block">Access</span>
      <span className="hidden w-24 md:block">Created</span>
      <span className="w-16 text-right">Size</span>
      <span className="w-28" />
    </div>
  );
}
