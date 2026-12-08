export function BrandLogo({ className = "" }: { className?: string }) {
  return (
    <p className={`flex items-center gap-1.5 text-xl font-semibold tracking-[-0.05em] ${className}`}>
      <svg aria-hidden="true" viewBox="0 0 48 48" className="size-6 flex-none fill-current">
        <path d="M38 6H21A9 9 0 0 0 21 24H38Z" />
        <path d="M10 24H27A9 9 0 0 1 27 42H10Z" />
      </svg>
      solopg
    </p>
  );
}
