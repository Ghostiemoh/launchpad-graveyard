import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DETAIL_TIMING, DetailStage, Rise, RiseRow, RollingNumber } from "@/components/motion";
import { ShareButtons } from "@/components/ShareButtons";
import { int } from "@/lib/format";
import { loadWalletReceipt, type WalletReceipt } from "@/lib/load";
import { isMint } from "@/lib/odds";

const money = (n: number) => `$${int(Math.round(n))}`;
const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

function summary(r: WalletReceipt): string {
  const { dead, alive, tooNew, valueDeadUsd } = r.summary;
  if (r.launchpadTokens === 0) return "This wallet holds no launchpad tokens.";
  const value = valueDeadUsd >= 1 ? `, with ${money(valueDeadUsd)} still sitting in them` : "";
  return `${int(dead)} of ${int(r.launchpadTokens)} launchpad tokens in this wallet are dead${value}. ${int(alive)} alive, ${int(tooNew)} too new to call.`;
}

export async function generateMetadata({ params }: PageProps<"/w/[owner]">): Promise<Metadata> {
  const { owner } = await params;
  const r = isMint(owner) ? await loadWalletReceipt(owner) : null;
  return {
    title: `Wallet graveyard ${short(owner)} · Launchpad Graveyard`,
    description: r ? summary(r) : "Every launchpad token in a Solana wallet, scored with CoinGecko data.",
  };
}

async function Content({ owner }: { owner: string }) {
  const r = await loadWalletReceipt(owner);
  if (!r) return <p className="text-[var(--ink-2)]">Couldn&apos;t read this wallet right now. Try again in a minute.</p>;
  const s = r.summary;
  return (
    <DetailStage>
      <Rise delayMs={DETAIL_TIMING.kicker}>
        <p className="text-sm uppercase tracking-[0.18em] text-[var(--ink-2)]">Wallet graveyard · {short(owner)}</p>
      </Rise>
      <Rise delayMs={DETAIL_TIMING.name}>
        <h1 className="mt-3 text-3xl font-semibold leading-tight text-[var(--ink-1)] sm:text-5xl">
          {r.launchpadTokens === 0 ? (
            "No launchpad tokens here"
          ) : (
            <>
              <RollingNumber value={`${int(s.dead)}`} delayMs={DETAIL_TIMING.figure} /> of {int(r.launchpadTokens)} launchpad tokens are
              dead
            </>
          )}
        </h1>
      </Rise>
      {s.valueDeadUsd >= 1 && (
        <Rise delayMs={DETAIL_TIMING.figure}>
          <p className="mt-4 text-2xl text-[var(--ink-1)]">{money(s.valueDeadUsd)} sits in them.</p>
        </Rise>
      )}

      <dl className="mt-8 grid grid-cols-3 gap-3">
        {(
          [
            ["Dead", s.dead],
            ["Alive", s.alive],
            ["Too new", s.tooNew],
          ] as const
        ).map(([label, n], i) => (
          <RiseRow key={label} index={i} className="rounded-2xl border border-[var(--hairline)] bg-[var(--glass)] p-4">
            <dt className="text-sm text-[var(--ink-2)]">{label}</dt>
            <dd className="mt-1 text-3xl font-semibold tabular-nums text-[var(--ink-1)]">{int(n)}</dd>
          </RiseRow>
        ))}
      </dl>

      {r.dead.length > 0 && (
        <ul className="mt-6 divide-y divide-[var(--hairline)] rounded-3xl border border-[var(--hairline)] bg-[var(--glass)] px-6">
          {r.dead.slice(0, 12).map((t, i) => (
            <li key={t.mint}>
              <RiseRow index={3 + i}>
                <div className="flex items-baseline justify-between gap-4 py-3 text-sm">
                  <a href={`/t/${t.mint}`} className="cursor-pointer truncate text-[var(--ink-1)] underline decoration-[var(--hairline)] underline-offset-4">
                    {t.label}
                  </a>
                  <span className="shrink-0 tabular-nums text-[var(--ink-2)]">
                    {t.launchpad ?? ""} {t.valueUsd !== null ? `· ${money(t.valueUsd)}` : ""}
                  </span>
                </div>
              </RiseRow>
            </li>
          ))}
        </ul>
      )}

      <Rise delayMs={DETAIL_TIMING.share} className="mt-6">
        <ShareButtons path={`/w/${owner}`} text={`${summary(r)} My launchpad graveyard:`} />
      </Rise>
      <p className="mt-8 text-sm text-[var(--ink-2)]">
        Read only: the address&apos;s token accounts come from Solana, and each launchpad token is scored with CoinGecko data. Dead
        means fewer than 10 trades or $500 of volume in the past 24 hours, or under $1,000 of liquidity.
      </p>
    </DetailStage>
  );
}

export default function Page({ params }: PageProps<"/w/[owner]">) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col px-5 py-12 sm:py-16">
      <Link href="/" className="mb-8 w-fit cursor-pointer text-sm text-[var(--ink-2)] underline underline-offset-4">
        ← Launchpad Graveyard
      </Link>
      <Suspense fallback={<p className="text-[var(--ink-2)]">Reading the wallet…</p>}>
        {params.then(({ owner }) => {
          if (!isMint(owner)) notFound();
          return <Content owner={owner} />;
        })}
      </Suspense>
      <p className="mt-10 text-sm text-[var(--ink-2)]">
        Data provided by{" "}
        <a className="cursor-pointer text-[var(--ink-1)] underline underline-offset-4" href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">
          CoinGecko
        </a>
        .
      </p>
    </main>
  );
}
