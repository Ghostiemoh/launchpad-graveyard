/**
 * Page structure for the editorial layout (.impeccable.md): a floating nav,
 * numbered chapters divided by space and hairlines, and a framed panel used
 * only where it holds a tool or a chart.
 */
import Link from "next/link";
import { Logo, LogoMark } from "@/components/Logo";

export function Nav() {
  const link = "cursor-pointer rounded-full px-3 py-1.5 text-[13px] text-[var(--ink-2)] transition-colors duration-200 hover:text-[var(--ink-1)]";
  return (
    <div className="sticky top-4 z-30 flex justify-center px-4">
      <nav
        aria-label="Main"
        className="flex w-full max-w-[1120px] items-center gap-2 rounded-full border border-[var(--hairline)] bg-[oklch(0.135_0.008_170/0.78)] py-2 pl-4 pr-2 shadow-[inset_0_1px_0_oklch(0.97_0.006_170/0.06)] backdrop-blur-xl"
      >
        <Link href="/" className="-my-2 mr-auto flex min-h-11 cursor-pointer items-center" aria-label="Launchpad Graveyard home">
          <span className="sm:hidden">
            <LogoMark size={28} />
          </span>
          <span className="hidden sm:inline">
            <Logo size={26} />
          </span>
        </Link>
        <div className="hidden items-center md:flex">
          <a className={link} href="#lifespans">Lifespans</a>
          <a className={link} href="#method">Method</a>
          <Link className={link} href="/report">Daily report</Link>
        </div>
        <ArrowButton href="#check">
          <span className="sm:hidden">Check wallet</span>
          <span className="hidden sm:inline">Check your wallet</span>
        </ArrowButton>
      </nav>
    </div>
  );
}

/** Primary action: pill with its arrow nested in its own circle (button-in-button). */
export function ArrowButton({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      className="group inline-flex shrink-0 cursor-pointer items-center gap-2.5 whitespace-nowrap min-h-11 rounded-full bg-[var(--accent)] py-1.5 pl-4 pr-1.5 text-[14px] font-semibold text-[var(--on-accent)] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97]"
    >
      {children}
      <span className="grid h-7 w-7 place-items-center rounded-full bg-[oklch(0.15_0.02_165/0.12)] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-[1px] group-hover:translate-x-[2px]">
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden>
          <path d="M3.5 8.5l5-5M4.5 3.5h4v4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    </a>
  );
}

export function GhostButton({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      className="inline-flex min-h-11 cursor-pointer items-center rounded-full border border-[var(--hairline)] px-5 py-2.5 text-[14px] text-[var(--ink-1)] transition-[transform,border-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[oklch(0.97_0.006_170/0.2)] active:scale-[0.97]"
    >
      {children}
    </a>
  );
}

/** Small mono label in a pill, above a headline. */
export function Eyebrow({ children, live = false }: { children: React.ReactNode; live?: boolean }) {
  return (
    <p className="inline-flex w-fit items-center gap-2 rounded-full border border-[var(--hairline)] px-3 py-1 font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--ink-2)]">
      {live && <span aria-hidden className="graveyard-breathe h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />}
      {children}
    </p>
  );
}

/**
 * A numbered chapter. Header (number, title, one-line lede) on the left,
 * content on the right; `wide` puts the content full width under the header.
 */
export function Chapter({
  id,
  n,
  title,
  lede,
  wide = false,
  children,
}: {
  id?: string;
  n: string;
  title: React.ReactNode;
  lede?: React.ReactNode;
  wide?: boolean;
  children: React.ReactNode;
}) {
  const header = (
    <header className="flex flex-col gap-4">
      <p className="font-mono text-[12px] tracking-[0.14em] text-[var(--accent)]">{n}</p>
      <h2 className="max-w-[18ch] text-balance text-[clamp(1.75rem,3.2vw,2.75rem)] font-bold leading-[1.02] tracking-[-0.035em] text-[var(--ink-1)]">
        {title}
      </h2>
      {lede && <p className="max-w-[46ch] text-[16px] leading-[1.7] text-[var(--ink-2)]">{lede}</p>}
    </header>
  );
  return (
    <section id={id} className="scroll-mt-28 border-t border-[var(--hairline)] py-[clamp(4rem,9vw,7.5rem)]">
      {wide ? (
        <div className="flex flex-col gap-12">
          <div className="grid grid-cols-1 items-end gap-6 lg:grid-cols-12 lg:gap-12">
            <div className="flex flex-col gap-4 lg:col-span-7">
              <p className="font-mono text-[12px] tracking-[0.14em] text-[var(--accent)]">{n}</p>
              <h2 className="max-w-[20ch] text-balance text-[clamp(1.75rem,3.2vw,2.75rem)] font-bold leading-[1.02] tracking-[-0.035em] text-[var(--ink-1)]">
                {title}
              </h2>
            </div>
            {lede && <p className="max-w-[46ch] text-[16px] leading-[1.7] text-[var(--ink-2)] lg:col-span-5">{lede}</p>}
          </div>
          {children}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-4">
            <div className="lg:sticky lg:top-28">{header}</div>
          </div>
          <div className="flex min-w-0 flex-col gap-8 lg:col-span-8">{children}</div>
        </div>
      )}
    </section>
  );
}

/** Double frame for a tool or a chart: an outer tray and an inner plate with a top highlight. */
export function Panel({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-[28px] bg-[oklch(0.185_0.012_170/0.45)] p-1.5 ring-1 ring-[var(--hairline)] ${className}`}>
      <div className="rounded-[22px] bg-[var(--surface)] p-5 shadow-[inset_0_1px_0_oklch(0.97_0.006_170/0.06)] sm:p-7">{children}</div>
    </div>
  );
}

/** "How we measure" disclosure: the method detail, out of the way until asked for. */
export function HowWeMeasure({ children }: { children: React.ReactNode }) {
  return (
    <details className="group text-[14px] leading-[1.7] text-[var(--ink-2)]">
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 font-mono text-[12px] uppercase tracking-[0.14em] text-[var(--ink-2)] transition-colors hover:text-[var(--ink-1)] [&::-webkit-details-marker]:hidden">
        <span className="grid h-4 w-4 place-items-center rounded-full border border-[var(--hairline)] text-[10px] transition-transform duration-200 group-open:rotate-45">+</span>
        How we measure
      </summary>
      <div className="mt-3 max-w-[68ch]">{children}</div>
    </details>
  );
}
