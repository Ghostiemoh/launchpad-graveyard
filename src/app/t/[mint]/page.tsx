import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ShareButtons } from "@/components/ShareButtons";
import { lifespanText, type Certificate } from "@/lib/certificate";
import { int, pct } from "@/lib/format";
import { loadCertificate } from "@/lib/load";
import { isMint } from "@/lib/odds";

const fmtDate = (sec: number) => {
  const d = new Date(sec * 1000);
  const day = d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
  return `${day}, ${time} UTC`;
};
const usd = (n: number) => `$${int(Math.round(n))}`;
const tokenName = (c: Certificate) => (c.symbol ? `$${c.symbol}` : (c.name ?? "Unknown token"));

/** One sentence for share text and metadata. */
function summary(c: Certificate): string {
  const name = tokenName(c);
  const life = c.life;
  if (!life) return `${name} has no pools on CoinGecko.`;
  if (!life.dead) return `${name} is still trading ${lifespanText(life.lifespanHours)} after launch.`;
  if (life.lifespanHours === 0) return `${name} never had a single hour with $100 of trading.`;
  const rank = c.outlived !== null && c.launchpadName ? `, longer than ${pct(c.outlived)} of ${c.launchpadName} launches` : "";
  return `${name} traded for ${lifespanText(life.lifespanHours)}${rank}.`;
}

export async function generateMetadata({ params }: PageProps<"/t/[mint]">): Promise<Metadata> {
  const { mint } = await params;
  const c = isMint(mint) ? await loadCertificate(mint) : null;
  return {
    title: c ? `${tokenName(c)}: death certificate · Launchpad Graveyard` : "Death certificate · Launchpad Graveyard",
    description: c ? summary(c) : "How long a Solana launch kept trading, from CoinGecko pool data.",
  };
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-6 border-b border-[var(--hairline)] py-3 last:border-0">
      <dt className="text-sm text-[var(--ink-2)]">{label}</dt>
      <dd className="text-right tabular-nums text-[var(--ink-1)]">{value}</dd>
    </div>
  );
}

async function Content({ mint }: { mint: string }) {
  const c = await loadCertificate(mint);
  if (!c) {
    return <p className="text-[var(--ink-2)]">Couldn&apos;t read this token from CoinGecko right now. Try again in a minute.</p>;
  }
  const life = c.life;
  const headline = !life
    ? "No trading found"
    : !life.dead
      ? `Still trading after ${lifespanText(life.lifespanHours)}`
      : life.lifespanHours === 0
        ? "Never really traded"
        : `Traded for ${lifespanText(life.lifespanHours)}`;

  return (
    <>
      <p className="text-sm uppercase tracking-[0.18em] text-[var(--ink-2)]">{life && !life.dead ? "Life so far" : "Death certificate"}</p>
      <h1 className="mt-3 break-words text-3xl font-semibold leading-tight text-[var(--ink-1)] sm:text-5xl">
        {tokenName(c)}
        {c.name && c.symbol ? <span className="ml-3 text-xl font-normal text-[var(--ink-2)] sm:text-2xl">{c.name}</span> : null}
      </h1>
      <p className="mt-4 text-2xl text-[var(--ink-1)]">{headline}</p>
      {life && c.outlived !== null && c.launchpadName && (
        <p className="mt-2 text-[var(--ink-2)]">
          {life.dead ? "Outlived" : "Has already outlived"} {pct(c.outlived)} of {c.launchpadName} launches.
        </p>
      )}

      <dl className="mt-8 rounded-3xl border border-[var(--hairline)] bg-[var(--glass)] px-6 py-2 backdrop-blur-xl">
        <Row label="Launchpad" value={c.launchpadName ?? "Not a tracked launchpad"} />
        {c.launchedAt && <Row label="Launched" value={fmtDate(Date.parse(c.launchedAt) / 1000)} />}
        {life && (
          <Row
            label="Last hour with $100+ of trading"
            value={c.lastActiveAt ? fmtDate(c.lastActiveAt - 3_600) : life.dead ? "Never" : "Within the last day"}
          />
        )}
        {life && <Row label="Busiest hour" value={life.peakAt ? `${usd(life.peakHourUsd)} at ${fmtDate(life.peakAt)}` : "n/a"} />}
        {life && <Row label="Volume over its life" value={usd(life.totalVolumeUsd)} />}
        <Row label="Graduated" value={c.snapshot.graduated ? "Yes" : "No"} />
      </dl>

      <div className="mt-6">
        <ShareButtons path={`/t/${mint}`} text={`${summary(c)} Death certificate from Launchpad Graveyard:`} />
      </div>

      <p className="mt-8 text-sm text-[var(--ink-2)]">
        Hourly trading from CoinGecko pool OHLCV, across the launch pool and the token&apos;s deepest pools. A token counts as gone
        after 24 hours without an hour of $100 in volume.{" "}
        <a
          className="cursor-pointer underline underline-offset-4"
          href={`https://www.geckoterminal.com/solana/tokens/${mint}`}
          target="_blank"
          rel="noreferrer"
        >
          See it on GeckoTerminal
        </a>
        .
      </p>
    </>
  );
}

export default function Page({ params }: PageProps<"/t/[mint]">) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col px-5 py-12 sm:py-16">
      <Link href="/" className="mb-8 w-fit cursor-pointer text-sm text-[var(--ink-2)] underline underline-offset-4">
        ← Launchpad Graveyard
      </Link>
      <Suspense fallback={<p className="text-[var(--ink-2)]">Reading its trading history…</p>}>
        {params.then(({ mint }) => {
          if (!isMint(mint)) notFound();
          return <Content mint={mint} />;
        })}
      </Suspense>
      <p className="mt-10 text-sm text-[var(--ink-2)]">
        Data provided by{" "}
        <a
          className="cursor-pointer text-[var(--ink-1)] underline underline-offset-4"
          href="https://www.coingecko.com/en/api"
          target="_blank"
          rel="noreferrer"
        >
          CoinGecko
        </a>
        .
      </p>
    </main>
  );
}
