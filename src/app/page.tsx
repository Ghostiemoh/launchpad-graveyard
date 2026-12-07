import Link from "next/link";
import { EmbedCode } from "@/components/EmbedCode";
import { PageStage, Reveal, RollingNumber } from "@/components/motion";
import { SurvivalChart } from "@/components/SurvivalChart";
import { TokenLookup } from "@/components/TokenLookup";
import { WalletCheck } from "@/components/WalletCheck";
import { seriesVar } from "@/lib/series";
import { buildBoard } from "@/lib/board";
import { CREATOR_STATUSES, type CreatorStatus } from "@/lib/creator";
import { int, pct, shortDate } from "@/lib/format";
import { loadSiteData } from "@/lib/load";
import { DEFAULT_RULE } from "@/lib/survival";

const CREATOR_LABEL: Record<CreatorStatus, string> = {
  holds: "Still holds their launch buy",
  "sold-some": "Sold part of it",
  "sold-all": "Sold all of it",
  "no-buy": "Made no launch buy",
  unknown: "Creator unknown",
};

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <section
      className={`rounded-3xl border border-[var(--hairline)] bg-[var(--glass)] p-6 shadow-[0_24px_80px_-32px_rgba(0,0,0,0.8)] backdrop-blur-xl sm:p-8 ${className}`}
    >
      {children}
    </section>
  );
}

export default async function Home() {
  const { cohorts, chain } = await loadSiteData();
  const board = buildBoard(cohorts);
  const ages = [...new Set(board.rows.flatMap((r) => r.points.map((p) => p.ageDays)))].sort((a, b) => a - b);
  const latestChain = chain[chain.length - 1];
  const creatorTotal = latestChain?.creatorSplit
    ? Object.values(latestChain.creatorSplit).reduce((sum, r) => sum + r.total, 0)
    : 0;

  return (
    <PageStage>
      <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-5 py-12 sm:py-16">
        <header className="flex flex-col gap-3">
          <p className="text-sm uppercase tracking-[0.18em] text-[var(--ink-2)]">Launchpad Graveyard</p>
          <h1 className="max-w-3xl text-3xl font-semibold leading-tight text-[var(--ink-1)] sm:text-5xl">
            How many Solana launches still have a market days later?
          </h1>
          <p className="max-w-2xl text-[var(--ink-2)]">
            Survival rate by launchpad, from fixed launch cohorts re-scored every run. A token counts as alive with at least{" "}
            {DEFAULT_RULE.minTrades24h} trades and ${int(DEFAULT_RULE.minVolume24hUsd)} of volume in the past 24 hours, and $
            {int(DEFAULT_RULE.minLiquidityUsd)} of liquidity.
          </p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[var(--ink-2)]">
            {board.updatedAt && <p>Updated {new Date(board.updatedAt).toUTCString().replace(" GMT", " UTC")}</p>}
            <Link href="/report" className="cursor-pointer text-[var(--ink-1)] underline underline-offset-4">
              Today&apos;s report and thread →
            </Link>
          </div>
        </header>

        {board.headline ? (
          <Card className="relative overflow-hidden">
            <div
              aria-hidden
              className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-[var(--critical)] opacity-[0.12] blur-3xl"
            />
            <p className="relative text-[clamp(3.5rem,12vw,7rem)] font-semibold leading-none tracking-tight text-[var(--ink-1)]">
              <RollingNumber value={pct(board.headline.deadShare)} />
            </p>
            <p className="mt-4 max-w-2xl text-lg text-[var(--ink-1)]">
              of {board.headline.name} launches have no real market one day after launch.
            </p>
            <p className="mt-2 text-sm text-[var(--ink-2)]">
              {board.headline.weighted
                ? `Hour-weighted estimate standing for ${int(board.headline.population)} launches in one UTC day.`
                : `From a sample of ${int(board.headline.population)} launches in one UTC day.`}
            </p>
          </Card>
        ) : (
          <Card>
            <p className="text-[var(--ink-2)]">No cohorts scored yet. Run the collector to fill this page.</p>
          </Card>
        )}

        <Reveal at={1}>
          <Card>
            <h2 className="text-xl font-semibold text-[var(--ink-1)]">Check your wallet</h2>
            <p className="mb-5 mt-1 text-sm text-[var(--ink-2)]">
              See every launchpad token you hold, which are already dead, how much value sits in them, and the odds for the rest.
            </p>
            <WalletCheck />
          </Card>
        </Reveal>

        <Reveal at={2}>
          <Card>
            <h2 className="text-xl font-semibold text-[var(--ink-1)]">Check a token</h2>
            <p className="mb-5 mt-1 text-sm text-[var(--ink-2)]">
              Paste a token address to see where it launched, whether it counts as alive right now, and the odds it is still alive
              later.
            </p>
            <TokenLookup />
          </Card>
        </Reveal>

        {board.rows.length > 0 && (
          <Reveal at={3}>
            <Card>
              <h2 className="text-xl font-semibold text-[var(--ink-1)]">Survival curve</h2>
              <p className="mb-6 mt-1 text-sm text-[var(--ink-2)]">
                Share still alive by days since launch. Hover or tab to a point for its interval and sample size.
              </p>
              <SurvivalChart rows={board.rows} />
            </Card>
          </Reveal>
        )}

        {board.rows.length > 0 && (
          <Reveal at={4}>
            <Card>
              <h2 className="text-xl font-semibold text-[var(--ink-1)]">By launchpad</h2>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[560px] border-collapse text-left text-sm">
                  <caption className="sr-only">Share of tokens alive by launchpad and days since launch</caption>
                  <thead>
                    <tr className="border-b border-[var(--hairline)] text-[var(--ink-2)]">
                      <th scope="col" className="py-3 pr-4 font-medium">
                        Launchpad
                      </th>
                      {ages.map((a) => (
                        <th key={a} scope="col" className="whitespace-nowrap px-3 py-3 text-right font-medium">
                          Day {a}
                        </th>
                      ))}
                      <th scope="col" className="whitespace-nowrap py-3 pl-3 text-right font-medium">
                        Launches / day
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {board.rows.map((r) => (
                      <tr key={r.launchpad} className="border-b border-[var(--hairline)] last:border-0">
                        <th scope="row" className="py-3 pr-4 font-medium text-[var(--ink-1)]">
                          <span
                            className="mr-2 inline-block h-2.5 w-2.5 rounded-full align-middle"
                            style={{ background: seriesVar(r.launchpad) }}
                          />
                          {r.name}
                        </th>
                        {ages.map((a) => {
                          const p = r.points.find((x) => x.ageDays === a);
                          return (
                            <td
                              key={a}
                              className="px-3 py-3 text-right tabular-nums text-[var(--ink-1)]"
                              title={p ? `95% interval ${pct(p.low)} to ${pct(p.high)}, ${int(p.sampled)} sampled` : undefined}
                            >
                              {p ? pct(p.rate) : <span className="text-[var(--ink-3)]">·</span>}
                            </td>
                          );
                        })}
                        <td className="py-3 pl-3 text-right tabular-nums text-[var(--ink-2)]">
                          {int(Math.max(...r.points.filter((p) => p.source === "registry").map((p) => p.population), 0))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {(board.smallSample.length > 0 || board.noLaunches.length > 0) && (
                <p className="mt-4 text-sm text-[var(--ink-2)]">
                  {board.smallSample.length > 0 &&
                    `Too few launches to rank fairly: ${board.smallSample.map((s) => `${s.name} (${int(s.population)})`).join(", ")}. `}
                  {board.noLaunches.length > 0 && `No launches found: ${board.noLaunches.map((s) => s.name).join(", ")}.`}
                </p>
              )}
            </Card>
          </Reveal>
        )}

        {latestChain?.creatorSplit && (
          <Reveal at={5}>
            <Card>
              <h2 className="text-xl font-semibold text-[var(--ink-1)]">What creators did</h2>
              <p className="mb-5 mt-1 text-sm text-[var(--ink-2)]">
                {int(creatorTotal)} pump.fun launches from {shortDate(latestChain.launchDate)} ({latestChain.ageDays} days ago), sampled
                straight from Solana blocks. Bars show each group&apos;s share of launches; the right column shows how many are still
                alive. Creator status is their position when scored, so this shows association, not cause.
              </p>
              <ul className="flex flex-col gap-3">
                {CREATOR_STATUSES.map((s) => {
                  const r = latestChain.creatorSplit![s];
                  if (!r?.total) return null;
                  const share = r.total / creatorTotal;
                  return (
                    <li key={s} className="grid grid-cols-[1fr_auto] items-baseline gap-x-4 sm:grid-cols-[18rem_1fr_8rem]">
                      <span className="text-[var(--ink-1)]">
                        {CREATOR_LABEL[s]} <span className="tabular-nums text-[var(--ink-2)]">· {pct(share)}</span>
                      </span>
                      <span className="col-span-2 row-start-2 mt-1 h-2 overflow-hidden rounded-full bg-[var(--track)] sm:col-span-1 sm:row-start-auto sm:mt-0">
                        <span className="block h-full rounded-full bg-[var(--series-1)]" style={{ width: `${Math.max(1, share * 100)}%` }} />
                      </span>
                      <span className="text-right tabular-nums text-[var(--ink-1)]">
                        {int(r.alive)} of {int(r.total)} alive
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Card>
          </Reveal>
        )}

        {board.rows.length > 0 && (
          <Reveal at={5}>
            <Card>
              <h2 className="text-xl font-semibold text-[var(--ink-1)]">Embed this chart</h2>
              <p className="mb-4 mt-1 text-sm text-[var(--ink-2)]">
                For newsletters and blogs. The embed is rebuilt with every data run, so it stays current after you publish.
              </p>
              <EmbedCode />
            </Card>
          </Reveal>
        )}

        <footer className="flex flex-col gap-2 pb-6 text-sm text-[var(--ink-2)]">
          <p>
            Method: recent launch days are captured from CoinGecko&apos;s onchain megafilter while it still lists every pool (it
            drops dead pools after about a week), sampled by hour and weighted by each hour&apos;s true launch count. Older
            cohorts are sampled directly from Solana blocks. Every token is scored through CoinGecko token data.
          </p>
          <p>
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
        </footer>
      </main>
    </PageStage>
  );
}
