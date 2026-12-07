import type { Metadata } from "next";
import Link from "next/link";
import { CopyButton } from "@/components/CopyButton";
import { shortDate } from "@/lib/format";
import { loadReport } from "@/lib/load";

export const metadata: Metadata = {
  title: "Daily report · Launchpad Graveyard",
  description: "Yesterday's Solana launchpad survival numbers, as a short note and a ready-to-post thread. Data from CoinGecko.",
};

export default async function Report() {
  const report = await loadReport();

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-5 py-12 sm:py-16">
      <Link href="/" className="cursor-pointer text-sm text-[var(--ink-2)] hover:text-[var(--ink-1)]">
        ← Launchpad Graveyard
      </Link>

      {!report ? (
        <p className="text-[var(--ink-2)]">No report yet. It is written after each data run.</p>
      ) : (
        <>
          <header className="flex flex-col gap-3">
            <p className="text-sm uppercase tracking-[0.18em] text-[var(--ink-2)]">Daily report · {shortDate(report.launchDate)} launches</p>
            <h1 className="text-3xl font-semibold leading-tight text-[var(--ink-1)] sm:text-4xl">{report.headline}</h1>
          </header>

          <ul className="flex flex-col gap-3 text-[var(--ink-1)]">
            {report.facts.map((f) => (
              <li key={f} className="rounded-2xl border border-[var(--hairline)] bg-[var(--glass)] px-5 py-4 backdrop-blur-xl">
                {f}
              </li>
            ))}
          </ul>

          <section className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-semibold text-[var(--ink-1)]">Ready-to-post thread</h2>
              <CopyButton text={report.thread.join("\n\n---\n\n")} label="Copy whole thread" />
            </div>
            <ol className="flex flex-col gap-3">
              {report.thread.map((post, i) => (
                <li key={i} className="flex flex-col gap-3 rounded-2xl border border-[var(--hairline)] bg-black/30 p-5">
                  <p className="whitespace-pre-line text-sm leading-relaxed text-[var(--ink-1)]">{post}</p>
                  <div className="flex items-center justify-between text-xs text-[var(--ink-3)]">
                    <span>
                      {i + 1}/{report.thread.length} · {post.length} characters
                    </span>
                    <CopyButton text={post} />
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <p className="text-xs text-[var(--ink-3)]">
            Written automatically from each run&apos;s data. Every sentence is a template filled with real numbers. Data provided by
            CoinGecko.
          </p>
        </>
      )}
    </main>
  );
}
