/**
 * Launchpad Graveyard mark: a headstone whose epitaph is a price line that
 * spikes once and flatlines. Colours follow the brand tokens.
 */
export function LogoMark({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden className={className}>
      <path d="M7 28V13.5C7 8.25 11.03 4 16 4s9 4.25 9 9.5V28" stroke="var(--ink-1)" strokeWidth="2.25" strokeLinecap="round" />
      <path d="M4 28h24" stroke="var(--ink-1)" strokeWidth="2.25" strokeLinecap="round" />
      <path d="M10.25 21h2.75l2.25-8.75 2.5 8.75h4" stroke="var(--accent)" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Mark plus wordmark, for the nav. */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark size={size} />
      <span className="text-[15px] font-bold tracking-[-0.03em] text-[var(--ink-1)]">
        Launchpad <span className="text-[var(--accent)]">Graveyard</span>
      </span>
    </span>
  );
}
