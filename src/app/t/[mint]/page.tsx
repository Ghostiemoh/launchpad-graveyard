import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DETAIL_TIMING, DetailStage, Rise, RiseRow, RollingNumber } from "@/components/motion";
import { ShareButtons } from "@/components/ShareButtons";
import { lifespanText, outlivedText, type Certificate } from "@/lib/certificate";
import { MIN_BASED_ON, type HoldOdds } from "@/lib/hold";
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
  if (!life.dead) {
    const h = c.hold;
    const odds =
      h && h.probability !== null && h.status !== "no-data" && h.status !== "beyond-data" && c.launchpadName
        ? ` Of ${c.launchpadName} tokens that traded this long, ${pct(h.probability)} were still trading a day later.`
        : "";
    return `${name} is still trading ${lifespanText(life.lifespanHours)} after launch.${odds}`;
  }
  if (life.lifespanHours === 0) return `${name} never had a single hour with $100 of trading.`;
  const rank = c.outlived !== null && c.launchpadName ? `, longer than ${outlivedText(c.outlived)} of ${c.launchpadName} launches` : "";
  return `${name} traded for ${lifespanText(life.lifespanHours)}${rank}.`;
}

export async function generateMetadata({ params }: PageProps<"/t/[mint]">): Promise<Metadata> {
  const { mint } = await params;
  const c = isMint(mint) ? await loadCertificate(mint) : null;
  return {
    title: c
      ? `${tokenName(c)}: ${c.life && !c.life.dead ? "hold or exit" : "death certificate"} · Launchpad Graveyard`
      : "Death certificate · Launchpad Graveyard",
    description: c ? summary(c) : "How long a Solana launch kept trading, from CoinGecko pool data.",
  };
}

function Row({ label, value, index }: { label: string; value: React.ReactNode; index: number }) {
  return (
    <RiseRow index={index} className="flex items-baseline justify-between gap-6 border-b border-[var(--hairline)] py-3 last:border-0">
      <dt className="text-sm text-[var(--ink-2)]">{label}</dt>
      <dd className="text-right tabular-nums text-[var(--ink-1)]">{value}</dd>
    </RiseRow>
  );
}

/** Hold or exit: the base rate for tokens on this launchpad that had traded this long. */
function HoldBlock({ hold, launchpad }: { hold: HoldOdds | null; launchpad: string | null }) {
  const box = "mt-8 rounded-3xl border border-[var(--hairline)] bg-[var(--glass)] p-6 backdrop-blur-xl";
  const title = <p className="text-sm uppercase tracking-[0.18em] text-[var(--ink-2)]">Hold or exit?</p>;
  if (!hold || !launchpad || hold.status === "no-data") {
    return (
      <section className={box}>
        {title}
        <p className="mt-3 text-[var(--ink-2)]">
          {launchpad ? `We don't have enough ${launchpad} lifespans yet to give odds.` : "It didn't launch on a launchpad we track, so there are no odds to give."}
        </p>
      </section>
    );
  }
  if (hold.status === "beyond-data" || hold.probability === null) {
    return (
      <section className={box}>
        {title}
        <p className="mt-3 text-[var(--ink-2)]">
          It has already outlasted every {launchpad} token we have followed for a day beyond its age, so we can&apos;t give odds yet.
        </p>
      </section>
    );
  }
  const p = hold.probability;
  const tone = p >= 0.5 ? "text-[var(--good)]" : p >= 0.15 ? "text-[var(--ink-1)]" : "text-[var(--critical)]";
  const traded = hold.livedHours < 1 ? "under an hour" : lifespanText(hold.livedHours);
  return (
    <section className={box}>
      {title}
      <p className={`mt-3 text-5xl font-semibold tabular-nums ${tone}`}>{pct(p)}</p>
      <p className="mt-2 text-[var(--ink-1)]">
        {hold.livedHours === 0
          ? `of ${launchpad} launches were still trading ${Math.round(hold.quietHours + hold.horizonHours)} hours after launch.`
          : `of ${launchpad} tokens that traded for ${traded} were still trading ${hold.horizonHours} hours later.`}
      </p>
      {hold.quietHours >= 2 && (
        <p className="mt-2 text-sm text-[var(--ink-2)]">
          It has gone {Math.floor(hold.quietHours)} hours without an hour of $100 in trading, which already lowers these odds. After 24
          quiet hours it counts as gone.
        </p>
      )}
      <p className="mt-3 text-sm text-[var(--ink-2)]">
        Based on {int(hold.basedOn)} sampled {launchpad} tokens that traded at least this long, weighted by launches per hour.
        {hold.status === "thin" && ` That's fewer than ${MIN_BASED_ON}, so treat this as a rough guide.`}
      </p>
      <p className="mt-3 text-xs text-[var(--ink-3)]">
        A base rate from past launches, not a forecast for this token, and not investment advice.
      </p>
    </section>
  );
}

async function Content({ mint }: { mint: string }) {
  const c = await loadCertificate(mint);
  if (!c) {
    return <p className="text-[var(--ink-2)]">Couldn&apos;t read this token from CoinGecko right now. Try again in a minute.</p>;
  }
  const life = c.life;
  // Headline as words plus a figure, so the figure can roll up like the home page's hero number.
  const [lead, figure] = !life
    ? ["No trading found", null]
    : !life.dead
      ? ["Still trading after ", lifespanText(life.lifespanHours)]
      : life.lifespanHours === 0
        ? ["Never really traded", null]
        : ["Traded for ", lifespanText(life.lifespanHours)];

  // Fact rows, in order; each takes the next slot in the cascade.
  const rows: Array<[string, React.ReactNode]> = [
    ["Launchpad", c.launchpadName ?? "Not a tracked launchpad"],
    ...(c.launchedAt ? [["Launched", fmtDate(Date.parse(c.launchedAt) / 1000)] as [string, React.ReactNode]] : []),
    ...(life
      ? ([
          ["Last hour with $100+ of trading", c.lastActiveAt ? fmtDate(c.lastActiveAt - 3_600) : life.dead ? "Never" : "Within the last day"],
          ["Busiest hour", life.peakAt ? `${usd(life.peakHourUsd)} at ${fmtDate(life.peakAt)}` : "n/a"],
          ["Volume over its life", usd(life.totalVolumeUsd)],
        ] as Array<[string, React.ReactNode]>)
      : []),
    ["Graduated", c.snapshot.graduated ? "Yes" : "No"],
  ];

  return (
    <DetailStage>
      <Rise delayMs={DETAIL_TIMING.kicker}>
        <p className="text-sm uppercase tracking-[0.18em] text-[var(--ink-2)]">{life && !life.dead ? "Life so far" : "Death certificate"}</p>
      </Rise>
      <Rise delayMs={DETAIL_TIMING.name}>
        <h1 className="mt-3 break-words text-3xl font-semibold leading-tight text-[var(--ink-1)] sm:text-5xl">
          {tokenName(c)}
          {c.name && c.symbol ? <span className="ml-3 text-xl font-normal text-[var(--ink-2)] sm:text-2xl">{c.name}</span> : null}
        </h1>
      </Rise>
      <Rise delayMs={DETAIL_TIMING.figure}>
        <p className="mt-4 text-2xl text-[var(--ink-1)]">
          {lead}
          {figure && <RollingNumber value={figure} delayMs={DETAIL_TIMING.figure} />}
        </p>
        {life && c.outlived !== null && c.launchpadName && (
          <p className="mt-2 text-[var(--ink-2)]">
            {life.dead ? "Outlived" : "Has already outlived"} {outlivedText(c.outlived)} of {c.launchpadName} launches.
          </p>
        )}
      </Rise>

      {life && !life.dead && (
        <Rise delayMs={DETAIL_TIMING.rows}>
          <HoldBlock hold={c.hold} launchpad={c.launchpadName} />
        </Rise>
      )}

      <dl className="mt-8 rounded-3xl border border-[var(--hairline)] bg-[var(--glass)] px-6 py-2 backdrop-blur-xl">
        {rows.map(([label, value], i) => (
          <Row key={label} label={label} value={value} index={i} />
        ))}
      </dl>

      <Rise delayMs={DETAIL_TIMING.share} className="mt-6">
        <ShareButtons path={`/t/${mint}`} text={`${summary(c)} ${life && !life.dead ? "Hold-or-exit check" : "Death certificate"} from Launchpad Graveyard:`} />
      </Rise>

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
    </DetailStage>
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
