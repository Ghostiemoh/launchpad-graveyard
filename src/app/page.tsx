import Link from "next/link";
import { EmbedCode } from "@/components/EmbedCode";
import { HoldTable } from "@/components/HoldTable";
import { IndexChart } from "@/components/IndexChart";
import { LifespanChart } from "@/components/LifespanChart";
import { CascadeRow, PageStage, Reveal, RollingNumber, RollWhenVisible, ScrollReveal } from "@/components/motion";
import { SurvivalChart } from "@/components/SurvivalChart";
import { TokenLookup } from "@/components/TokenLookup";
import { WalletCheck } from "@/components/WalletCheck";
import { seriesVar } from "@/lib/series";
import { buildBoard } from "@/lib/board";
import { CREATOR_STATUSES, type CreatorStatus } from "@/lib/creator";
import { int, pct, shortDate } from "@/lib/format";
import { cliffAge, listedShare } from "@/lib/indexBias";
import { LAUNCHPADS } from "@/lib/launchpads";
import { holdTable } from "@/lib/hold";
import { loadHoldCurves, loadIndexBias, loadLifespans, loadSiteData } from "@/lib/load";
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
  const [{ cohorts, chain, graduation }, bias, lifespans, holdCurves] = await Promise.all([
    loadSiteData(),
    loadIndexBias(),
    loadLifespans(),
    loadHoldCurves(),
  ]);
  const holdRows = holdTable(holdCurves, LAUNCHPADS.map((l) => l.id));
  const board = buildBoard(cohorts);
  const ages = [...new Set(board.rows.flatMap((r) => r.points.map((p) => p.ageDays)))].sort((a, b) => a - b);
  const latestChain = chain[chain.length - 1];
  const creatorTotal = latestChain?.creatorSplit
    ? Object.values(latestChain.creatorSplit).reduce((sum, r) => sum + r.total, 0)
    : 0;

  // The index drop-off, for launchpads with enough launches per hour to read a shape.
  const nameOf = (id: string) => LAUNCHPADS.find((l) => l.id === id)?.name ?? id;
  const indexLines = bias
    ? Object.entries(bias.listed)
        .filter(([, pts]) => pts.filter((p) => p.ageDays <= 6).reduce((s, p) => s + p.pools, 0) / 6 >= 10)
        .map(([launchpad, pts]) => ({ launchpad, name: nameOf(launchpad), points: listedShare(pts) }))
    : [];
  const pumpCliff = bias?.listed["pump-fun"] ? cliffAge(bias.listed["pump-fun"]) : null;
  const naive30 = bias?.naive.find((n) => n.launchpad === "pump-fun" && n.ageDays === 30);
  const pumpDays = cohorts
    .filter((c) => c.launchpad === "pump-fun" && c.source === "registry" && c.weighted?.population)
    .map((c) => c.weighted!.population)
    .sort((a, b) => a - b);
  const pumpPerDay = pumpDays.length ? pumpDays[Math.floor(pumpDays.length / 2)] : null;
  const chain30 = chain.find((c) => c.ageDays >= 28);

  // Lifespans: launchpads with enough sampled tokens to draw a curve, biggest first.
  const lives = (lifespans?.launchpads ?? [])
    // Small launchpads give a handful of tokens over a week; too few for a curve.
    .filter((l) => l.sampled >= 150)
    .sort((a, b) => b.population - a.population);
  const pumpLife = lives.find((l) => l.launchpad === "pump-fun");
  const grads = graduation.filter((g) => g.graduated > 0 && g.total >= 200).sort((a, b) => b.total - a.total);
  const hours = (h: number | null) => (h === null ? "n/a" : h < 1 ? "under an hour" : h < 48 ? `${Math.round(h)} hours` : `${Math.round(h / 24)} days`);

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

        {pumpLife ? (
          <Card className="relative overflow-hidden">
            <div
              aria-hidden
              className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-[var(--critical)] opacity-[0.12] blur-3xl"
            />
            <p className="relative text-[clamp(3.5rem,12vw,7rem)] font-semibold leading-none tracking-tight text-[var(--ink-1)]">
              <RollingNumber value={pct(1 - pumpLife.at.h24)} />
            </p>
            <p className="mt-4 max-w-2xl text-lg text-[var(--ink-1)]">
              of {nameOf("pump-fun")} launches stop trading within 24 hours.
            </p>
            <p className="mt-2 max-w-2xl text-sm text-[var(--ink-2)]">
              {pct(pumpLife.neverActive)} never have a single hour with ${int(lifespans!.minHourUsd)} of volume. From hourly trading of{" "}
              {int(pumpLife.sampled)} tokens sampled across {pumpLife.launchDates.length} launch days, weighted to stand for{" "}
              {int(pumpLife.population)} launches.
            </p>
          </Card>
        ) : board.headline ? (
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


        {lives.length > 0 && (
          <Reveal at={1}>
            <Card>
              <h2 className="text-xl font-semibold text-[var(--ink-1)]">How long launches keep trading</h2>
              <p className="mb-6 mt-1 max-w-3xl text-sm text-[var(--ink-2)]">
                Hour by hour, from CoinGecko pool OHLCV. A token is trading in an hour with at least ${int(lifespans!.minHourUsd)} of
                volume across its pools, and counts as gone once {lifespans!.deadAfterHours} hours pass without one. Tokens not yet
                gone count only up to their last hour of trading (Kaplan-Meier), so young cohorts don&apos;t flatter the curve. Trading is read in
                clock hours, so the first hour is coarse.
              </p>
              <LifespanChart
                lines={lives.map((l) => ({ launchpad: l.launchpad, name: nameOf(l.launchpad), sampled: l.sampled, curve: l.curve }))}
              />
              <div className="mt-6 overflow-x-auto">
                <table className="w-full min-w-[620px] border-collapse text-left text-sm">
                  <caption className="sr-only">Lifespan of launched tokens by launchpad</caption>
                  <thead>
                    <tr className="border-b border-[var(--hairline)] text-[var(--ink-2)]">
                      <th scope="col" className="py-3 pr-4 font-medium">Launchpad</th>
                      <th scope="col" className="px-3 py-3 text-right font-medium">Half gone after</th>
                      <th scope="col" className="px-3 py-3 text-right font-medium">Trading at 1h</th>
                      <th scope="col" className="px-3 py-3 text-right font-medium">at 24h</th>
                      <th scope="col" className="px-3 py-3 text-right font-medium">at 3 days</th>
                      <th scope="col" className="py-3 pl-3 text-right font-medium">Sampled</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lives.map((l, i) => (
                      <CascadeRow key={l.launchpad} index={i} at={1} className="border-b border-[var(--hairline)] last:border-0">
                        <th scope="row" className="py-3 pr-4 font-medium text-[var(--ink-1)]">
                          <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: seriesVar(l.launchpad) }} />
                          {nameOf(l.launchpad)}
                        </th>
                        <td className="px-3 py-3 text-right tabular-nums text-[var(--ink-1)]">
                          {l.medianHours === 0 ? "never a $100 hour" : hours(l.medianHours)}
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums text-[var(--ink-1)]">{pct(l.at.h1)}</td>
                        <td className="px-3 py-3 text-right tabular-nums text-[var(--ink-1)]">{pct(l.at.h24)}</td>
                        <td className="px-3 py-3 text-right tabular-nums text-[var(--ink-1)]">{pct(l.at.h72)}</td>
                        <td className="py-3 pl-3 text-right tabular-nums text-[var(--ink-2)]">{int(l.sampled)}</td>
                      </CascadeRow>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </Reveal>
        )}

        <Reveal at={2}>
          <Card>
            <h2 className="text-xl font-semibold text-[var(--ink-1)]">Check your wallet</h2>
            <p className="mb-5 mt-1 text-sm text-[var(--ink-2)]">
              See every launchpad token you hold, which are already dead, how much value sits in them, and the odds for the rest.
            </p>
            <WalletCheck />
          </Card>
        </Reveal>

        <Reveal at={3}>
          <Card>
            <h2 className="text-xl font-semibold text-[var(--ink-1)]">Hold or exit?</h2>
            <p className="mb-5 mt-1 text-sm text-[var(--ink-2)]">
              Paste a token you hold. See where it launched, whether it still counts as alive, and how many tokens like it were still
              trading a day later.
            </p>
            <TokenLookup />
            <HoldTable rows={holdRows} />
          </Card>
        </Reveal>

        {board.rows.length > 0 && (
          <Reveal at={4}>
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
          <Reveal at={5}>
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



        {grads.length > 0 && (
          <ScrollReveal>
            <Card>
              <h2 className="text-xl font-semibold text-[var(--ink-1)]">Does graduating help?</h2>
              <p className="mb-5 mt-1 max-w-3xl text-sm text-[var(--ink-2)]">
                Graduation is when a token fills its bonding curve and moves to a regular pool. Tokens {grads[0].ages[0]} to{" "}
                {grads[0].ages[grads[0].ages.length - 1]} days old, alive by the rule above. On some launchpads the creator sets the
                bar, so &ldquo;graduates&rdquo; there often move into pools holding a few dollars.
              </p>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                  <caption className="sr-only">Graduation rate and survival of graduates against other launches</caption>
                  <thead>
                    <tr className="border-b border-[var(--hairline)] text-[var(--ink-2)]">
                      <th scope="col" className="py-3 pr-4 font-medium">Launchpad</th>
                      <th scope="col" className="px-3 py-3 text-right font-medium">Graduated</th>
                      <th scope="col" className="px-3 py-3 text-right font-medium">Graduates alive</th>
                      <th scope="col" className="px-3 py-3 text-right font-medium">Others alive</th>
                      <th scope="col" className="py-3 pl-3 text-right font-medium">Graduates under $100 liquidity</th>
                    </tr>
                  </thead>
                  <tbody>
                    {grads.map((g, i) => {
                      const others = g.total - g.graduated;
                      return (
                        <CascadeRow key={g.launchpad} index={i} className="border-b border-[var(--hairline)] last:border-0">
                          <th scope="row" className="py-3 pr-4 font-medium text-[var(--ink-1)]">
                            <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: seriesVar(g.launchpad) }} />
                            {nameOf(g.launchpad)}
                          </th>
                          <td className="px-3 py-3 text-right tabular-nums text-[var(--ink-1)]">{pct(g.graduated / g.total)}</td>
                          <td className="px-3 py-3 text-right tabular-nums text-[var(--ink-1)]" title={`${int(g.graduatesAlive)} of ${int(g.graduated)}`}>
                            {pct(g.graduatesAlive / g.graduated)} <span className="text-[var(--ink-3)]">({int(g.graduatesAlive)}/{int(g.graduated)})</span>
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums text-[var(--ink-1)]" title={`${int(g.othersAlive)} of ${int(others)}`}>
                            {others ? pct(g.othersAlive / others) : "n/a"} <span className="text-[var(--ink-3)]">({int(g.othersAlive)}/{int(others)})</span>
                          </td>
                          <td className="py-3 pl-3 text-right tabular-nums text-[var(--ink-1)]">{pct(g.hollow / g.graduated)}</td>
                        </CascadeRow>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          </ScrollReveal>
        )}

        {bias && indexLines.length > 0 && (
          <ScrollReveal>
            <Card>
              <h2 className="text-xl font-semibold text-[var(--ink-1)]">Why most launch survival numbers are wrong</h2>
              <p className="mb-6 mt-1 max-w-3xl text-sm text-[var(--ink-2)]">
                The obvious way to study old launches is to ask CoinGecko&apos;s onchain megafilter for pools created 7 or 30 days
                ago. But about a week after launch it stops listing most dead pools. The chart counts every pool still listed for
                one launch hour at each age{pumpCliff ? `: for ${nameOf("pump-fun")}, most of an hour's pools vanish at day ${pumpCliff}` : ""}.
                Only survivors stay, so any rate read from what is left looks healthier than it is.
              </p>
              <IndexChart lines={indexLines} cliff={pumpCliff} />
              {naive30 && (
                <dl className="mt-8 grid gap-4 sm:grid-cols-3">
                  <div className="rounded-2xl border border-[var(--hairline)] p-4">
                    <dt className="text-sm text-[var(--ink-2)]">Still listed for a {nameOf("pump-fun")} launch day 30 days ago</dt>
                    <dd className="mt-2 text-3xl font-semibold tabular-nums text-[var(--ink-1)]"><RollWhenVisible value={int(naive30.listed)} /></dd>
                    {pumpPerDay && (
                      <dd className="mt-1 text-sm text-[var(--ink-2)]">of about {int(Math.round(pumpPerDay / 1000) * 1000)} launched on a typical day</dd>
                    )}
                  </div>
                  <div className="rounded-2xl border border-[var(--hairline)] p-4">
                    <dt className="text-sm text-[var(--ink-2)]">Day-30 survival read off what is still listed</dt>
                    <dd className="mt-2 text-3xl font-semibold tabular-nums text-[var(--ink-1)]"><RollWhenVisible value={pct(naive30.rate)} delayMs={120} /></dd>
                    <dd className="mt-1 text-sm text-[var(--ink-2)]">
                      {int(naive30.alive)} of {int(naive30.listed)} alive
                    </dd>
                  </div>
                  {chain30 && (
                    <div className="rounded-2xl border border-[var(--hairline)] p-4">
                      <dt className="text-sm text-[var(--ink-2)]">Day-30 survival from launches sampled on Solana</dt>
                      <dd className="mt-2 text-3xl font-semibold tabular-nums text-[var(--ink-1)]"><RollWhenVisible value={pct(chain30.survival.rate)} delayMs={240} /></dd>
                      <dd className="mt-1 text-sm text-[var(--ink-2)]">
                        {int(chain30.survival.alive)} of {int(chain30.survival.total)} alive, 95% upper bound {pct(chain30.survival.high)}
                      </dd>
                    </div>
                  )}
                </dl>
              )}
              <p className="mt-6 max-w-3xl text-sm text-[var(--ink-2)]">
                How this site avoids it: every launch day is saved while megafilter still lists all of it, sampled by hour and
                weighted by each hour&apos;s exact launch count, and the same saved tokens are re-scored every run. Cohorts older than
                a week come straight from Solana blocks. Measured {shortDate(bias.measuredAt.slice(0, 10))} with{" "}
                <code className="text-[var(--ink-1)]">npm run measure-index</code>.
              </p>
            </Card>
          </ScrollReveal>
        )}

        {latestChain?.creatorSplit && (
          <ScrollReveal>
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
          </ScrollReveal>
        )}

        {board.rows.length > 0 && (
          <ScrollReveal>
            <Card>
              <h2 className="text-xl font-semibold text-[var(--ink-1)]">Embed this chart</h2>
              <p className="mb-4 mt-1 text-sm text-[var(--ink-2)]">
                For newsletters and blogs. The embed is rebuilt with every data run, so it stays current after you publish.
              </p>
              <EmbedCode />
            </Card>
          </ScrollReveal>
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
