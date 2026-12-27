import type { Metadata } from "next";
import Link from "next/link";
import { EmbedCode } from "@/components/EmbedCode";
import { Graveyard } from "@/components/Graveyard";
import { HoldTable } from "@/components/HoldTable";
import { IndexChart } from "@/components/IndexChart";
import { LifespanChart } from "@/components/LifespanChart";
import { LogoMark } from "@/components/Logo";
import { CascadeRow, PageStage, Reveal, RollingNumber, ScrollReveal } from "@/components/motion";
import { ArrowButton, Chapter, Eyebrow, GhostButton, HowWeMeasure, Nav, Panel } from "@/components/site";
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

// Set here, not in the layout, so other pages do not inherit the home page address.
export const metadata: Metadata = { alternates: { canonical: "/" } };

const CREATOR_LABEL: Record<CreatorStatus, string> = {
  holds: "Still held their launch buy",
  "sold-some": "Sold part of it",
  "sold-all": "Sold all of it",
  "no-buy": "Made no launch buy",
  unknown: "Creator unknown",
};

/* Shared table styles: flat rows on hairlines, mono figures. */
const TH = "py-3 font-mono text-[11px] font-normal uppercase tracking-[0.12em] text-[var(--ink-3)]";
const TD = "py-3.5 text-right font-mono text-[14px] tabular-nums text-[var(--ink-1)]";
const ROW = "border-t border-[var(--hairline)]";

function LaunchpadName({ id, name }: { id: string; name: string }) {
  return (
    <span className="inline-flex items-center gap-2.5 text-[15px] text-[var(--ink-1)]">
      <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: seriesVar(id) }} />
      {name}
    </span>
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
  const soldAll = latestChain?.creatorSplit?.["sold-all"];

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
  const lives = (lifespans?.launchpads ?? []).filter((l) => l.sampled >= 150).sort((a, b) => b.population - a.population);
  const pumpLife = lives.find((l) => l.launchpad === "pump-fun");
  const deadPer100 = pumpLife ? Math.round((1 - pumpLife.at.h24) * 100) : null;
  const grads = graduation.filter((g) => g.graduated > 0 && g.total >= 200).sort((a, b) => b.total - a.total);
  const pumpGrad = grads.find((g) => g.launchpad === "pump-fun");
  const gradLift =
    pumpGrad && pumpGrad.othersAlive > 0
      ? pumpGrad.graduatesAlive / pumpGrad.graduated / (pumpGrad.othersAlive / (pumpGrad.total - pumpGrad.graduated))
      : null;
  const hours = (h: number | null) => (h === null ? "n/a" : h < 1 ? "under an hour" : h < 48 ? `${Math.round(h)} hours` : `${Math.round(h / 24)} days`);
  const updated = board.updatedAt
    ? new Date(board.updatedAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" })
    : null;

  return (
    <PageStage>
      <Nav />
      <main className="mx-auto w-full max-w-[1120px] px-5 sm:px-8">
        {/* ── Hero: the finding as a sentence, and the graveyard that shows it ── */}
        <section className="grid grid-cols-1 items-center gap-14 pb-[clamp(4rem,8vw,7rem)] pt-[clamp(3.5rem,8vw,7rem)] lg:grid-cols-12 lg:gap-10">
          <div className="flex flex-col gap-7 lg:col-span-7">
            <Eyebrow live>
              {pumpLife ? `${int(pumpLife.population)} pump.fun launches tracked` : "Solana launchpads"}
              {updated ? ` · ${updated} UTC` : ""}
            </Eyebrow>
            {pumpLife && deadPer100 !== null ? (
              <h1 className="max-w-[16ch] text-balance text-[clamp(2.6rem,5.2vw,4.75rem)] font-bold leading-[0.96] tracking-[-0.045em] text-[var(--ink-1)]">
                <span className="text-[var(--accent)]">
                  <RollingNumber value={String(deadPer100)} />
                </span>{" "}
                of every 100 pump.fun launches are dead within a day.
              </h1>
            ) : (
              <h1 className="max-w-[16ch] text-[clamp(2.5rem,5.5vw,4.5rem)] font-bold leading-[0.98] tracking-[-0.04em]">
                How long Solana launches keep trading.
              </h1>
            )}
            {pumpLife && (
              <p className="max-w-[46ch] text-[17px] leading-[1.7] text-[var(--ink-2)]">
                Measured hour by hour from CoinGecko pool data. {pct(pumpLife.neverActive)} never trade $
                {int(lifespans!.minHourUsd)} in a single hour; only {pct(pumpLife.at.h1)} are still trading an hour after launch.
              </p>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <ArrowButton href="#check">Check your wallet</ArrowButton>
              <GhostButton href="#method">Why most numbers are wrong</GhostButton>
            </div>
          </div>
          {pumpLife && deadPer100 !== null && (
            <div className="flex flex-col gap-5 lg:col-span-5">
              <Graveyard
                alive={100 - deadPer100}
                label={`${deadPer100} headstones and ${100 - deadPer100} living marks: of every 100 pump.fun launches, ${deadPer100} stop trading within 24 hours.`}
              />
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--ink-3)]">
                1 mark = 1% · <span className="text-[var(--accent)]">green</span> = trading after 24h
              </p>
            </div>
          )}
        </section>

        {/* ── 01 Lifespans ── */}
        {lives.length > 0 && pumpLife && (
          <Reveal at={1}>
            <Chapter
              id="lifespans"
              wide
              n="01 — LIFESPANS"
              title="Most are gone before their first hour ends."
              lede={`Share of launches still trading, by hours since launch. On pump.fun, ${pct(pumpLife.at.h1)} are left after an hour and ${pct(pumpLife.at.h24)} after a day.`}
            >
              <Panel>
                <LifespanChart
                  lines={lives.map((l) => ({ launchpad: l.launchpad, name: nameOf(l.launchpad), sampled: l.sampled, curve: l.curve }))}
                />
              </Panel>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] border-collapse text-left">
                  <caption className="sr-only">Lifespan of launched tokens by launchpad</caption>
                  <thead>
                    <tr>
                      <th scope="col" className={`${TH} pr-4 text-left`}>Launchpad</th>
                      <th scope="col" className={`${TH} px-3 text-right`}>Half gone</th>
                      <th scope="col" className={`${TH} px-3 text-right`}>1 hour</th>
                      <th scope="col" className={`${TH} px-3 text-right`}>24 hours</th>
                      <th scope="col" className={`${TH} px-3 text-right`}>3 days</th>
                      <th scope="col" className={`${TH} pl-3 text-right`}>Sampled</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lives.map((l, i) => (
                      <CascadeRow key={l.launchpad} index={i} at={1} className={ROW}>
                        <th scope="row" className="py-3.5 pr-4 text-left font-normal">
                          <LaunchpadName id={l.launchpad} name={nameOf(l.launchpad)} />
                        </th>
                        <td className={`${TD} px-3 text-[var(--ink-2)]`}>{l.medianHours === 0 ? "never $100/h" : hours(l.medianHours)}</td>
                        <td className={`${TD} px-3`}>{pct(l.at.h1)}</td>
                        <td className={`${TD} px-3 text-[var(--accent-soft)]`}>{pct(l.at.h24)}</td>
                        <td className={`${TD} px-3`}>{pct(l.at.h72)}</td>
                        <td className={`${TD} pl-3 text-[var(--ink-3)]`}>{int(l.sampled)}</td>
                      </CascadeRow>
                    ))}
                  </tbody>
                </table>
              </div>
              <HowWeMeasure>
                Hour by hour, from CoinGecko pool OHLCV. A token is trading in an hour with at least ${int(lifespans!.minHourUsd)} of
                volume across its pools, and counts as gone once {lifespans!.deadAfterHours} hours pass without one. Tokens not yet
                gone count only up to their last hour of trading (Kaplan-Meier), so young cohorts don&apos;t flatter the curve, and every
                rate is weighted by how many tokens launched in each hour. Trading is read in clock hours, so the first hour is coarse.
              </HowWeMeasure>
            </Chapter>
          </Reveal>
        )}

        {/* ── 02 Check yours ── */}
        <Reveal at={2}>
          <Chapter
            id="check"
            n="02 — CHECK YOURS"
            title="Is your bag already in the ground?"
            lede="Connect a wallet or paste an address to see every launchpad token you hold and which are already dead. Or paste one token for its odds. Read only: nothing is ever signed."
          >
            <Panel>
              <h3 className="mb-1 text-[20px] font-bold tracking-[-0.02em]">Your wallet</h3>
              <p className="mb-6 text-[14px] text-[var(--ink-2)]">Dead, alive or too new to call, with the value left in each.</p>
              <WalletCheck />
            </Panel>
            <Panel>
              <h3 className="mb-1 text-[20px] font-bold tracking-[-0.02em]">Hold or exit?</h3>
              <p className="mb-6 text-[14px] text-[var(--ink-2)]">
                Paste a token. See where it launched, whether it still trades, and how many like it lasted another day.
              </p>
              <TokenLookup />
              <HoldTable rows={holdRows} />
            </Panel>
          </Chapter>
        </Reveal>

        {/* ── 03 Day by day ── */}
        {board.rows.length > 0 && (
          <ScrollReveal>
            <Chapter
              wide
              n="03 — DAY BY DAY"
              title="The same launches, followed for a month."
              lede={`Each launch day is saved while it is complete and re-scored every run. Alive means ${DEFAULT_RULE.minTrades24h} trades, $${int(DEFAULT_RULE.minVolume24hUsd)} of volume in 24 hours and $${int(DEFAULT_RULE.minLiquidityUsd)} of liquidity.`}
            >
              <Panel>
                <SurvivalChart rows={board.rows} />
              </Panel>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] border-collapse text-left">
                  <caption className="sr-only">Share of tokens alive by launchpad and days since launch</caption>
                  <thead>
                    <tr>
                      <th scope="col" className={`${TH} pr-4 text-left`}>Launchpad</th>
                      {ages.map((a) => (
                        <th key={a} scope="col" className={`${TH} whitespace-nowrap px-3 text-right`}>
                          Day {a}
                        </th>
                      ))}
                      <th scope="col" className={`${TH} whitespace-nowrap pl-3 text-right`}>Launches/day</th>
                    </tr>
                  </thead>
                  <tbody>
                    {board.rows.map((r, i) => (
                      <CascadeRow key={r.launchpad} index={i} className={ROW}>
                        <th scope="row" className="py-3.5 pr-4 text-left font-normal">
                          <LaunchpadName id={r.launchpad} name={r.name} />
                        </th>
                        {ages.map((a) => {
                          const p = r.points.find((x) => x.ageDays === a);
                          return (
                            <td
                              key={a}
                              className={`${TD} px-3`}
                              title={p ? `95% interval ${pct(p.low)} to ${pct(p.high)}, ${int(p.sampled)} sampled` : undefined}
                            >
                              {p ? pct(p.rate) : <span className="text-[var(--ink-3)]">·</span>}
                            </td>
                          );
                        })}
                        <td className={`${TD} pl-3 text-[var(--ink-2)]`}>
                          {int(Math.max(...r.points.filter((p) => p.source === "registry").map((p) => p.population), 0))}
                        </td>
                      </CascadeRow>
                    ))}
                  </tbody>
                </table>
              </div>
              {(board.smallSample.length > 0 || board.noLaunches.length > 0) && (
                <p className="text-[13px] text-[var(--ink-3)]">
                  {board.smallSample.length > 0 &&
                    `Too few launches to rank fairly: ${board.smallSample.map((s) => `${s.name} (${int(s.population)})`).join(", ")}. `}
                  {board.noLaunches.length > 0 && `No launches found: ${board.noLaunches.map((s) => s.name).join(", ")}.`}
                </p>
              )}
            </Chapter>
          </ScrollReveal>
        )}

        {/* ── 04 Graduation ── */}
        {grads.length > 0 && (
          <ScrollReveal>
            <Chapter
              n="04 — GRADUATION"
              title={
                gradLift && gradLift >= 2 ? (
                  <>
                    Graduating makes a pump.fun token <span className="text-[var(--accent)]">{Math.round(gradLift)}×</span> likelier to
                    survive.
                  </>
                ) : (
                  "Does graduating help?"
                )
              }
              lede={`Graduates against every other launch, ${grads[0].ages[0]} to ${grads[0].ages[grads[0].ages.length - 1]} days old. Where the creator sets the bar, "graduating" often means moving into a pool worth a few dollars.`}
            >
              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px] border-collapse text-left">
                  <caption className="sr-only">Graduation rate and survival of graduates against other launches</caption>
                  <thead>
                    <tr>
                      <th scope="col" className={`${TH} pr-4 text-left`}>Launchpad</th>
                      <th scope="col" className={`${TH} px-3 text-right`}>Graduated</th>
                      <th scope="col" className={`${TH} px-3 text-right`}>Graduates alive</th>
                      <th scope="col" className={`${TH} px-3 text-right`}>Others alive</th>
                      <th scope="col" className={`${TH} pl-3 text-right`}>Grads under $100</th>
                    </tr>
                  </thead>
                  <tbody>
                    {grads.map((g, i) => {
                      const others = g.total - g.graduated;
                      return (
                        <CascadeRow key={g.launchpad} index={i} className={ROW}>
                          <th scope="row" className="py-3.5 pr-4 text-left font-normal">
                            <LaunchpadName id={g.launchpad} name={nameOf(g.launchpad)} />
                          </th>
                          <td className={`${TD} px-3`}>{pct(g.graduated / g.total)}</td>
                          <td className={`${TD} px-3 text-[var(--accent-soft)]`} title={`${int(g.graduatesAlive)} of ${int(g.graduated)}`}>
                            {pct(g.graduatesAlive / g.graduated)}
                            <span className="ml-1.5 text-[12px] text-[var(--ink-3)]">{int(g.graduatesAlive)}/{int(g.graduated)}</span>
                          </td>
                          <td className={`${TD} px-3`} title={`${int(g.othersAlive)} of ${int(others)}`}>
                            {others ? pct(g.othersAlive / others) : "n/a"}
                            <span className="ml-1.5 text-[12px] text-[var(--ink-3)]">{int(g.othersAlive)}/{int(others)}</span>
                          </td>
                          <td className={`${TD} pl-3 text-[var(--ink-2)]`}>{pct(g.hollow / g.graduated)}</td>
                        </CascadeRow>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Chapter>
          </ScrollReveal>
        )}

        {/* ── 05 Method: full width ── */}
        {bias && indexLines.length > 0 && (
          <ScrollReveal>
            <Chapter
              id="method"
              wide
              n="05 — METHOD"
              title="Most launch survival numbers are wrong."
              lede={`The obvious way to study old launches is to ask CoinGecko's pool search for pools created weeks ago. But it stops listing most dead pools${pumpCliff ? ` at day ${pumpCliff}` : " after a week"}, so only survivors are left to count.`}
            >
              <Panel>
                <IndexChart lines={indexLines} cliff={pumpCliff} />
              </Panel>
              {naive30 && (
                <dl className="grid grid-cols-1 divide-y divide-[var(--hairline)] border-y border-[var(--hairline)] md:grid-cols-3 md:divide-x md:divide-y-0">
                  <div className="flex flex-col gap-2 py-6 md:pr-8">
                    <dt className="text-[14px] text-[var(--ink-2)]">Still listed, for a pump.fun launch day 30 days ago</dt>
                    <dd className="font-mono text-[clamp(2rem,3.6vw,2.75rem)] leading-none tracking-[-0.04em] text-[var(--ink-1)]">
                      {int(naive30.listed)}
                    </dd>
                    {pumpPerDay && (
                      <dd className="text-[13px] text-[var(--ink-3)]">of about {int(Math.round(pumpPerDay / 1000) * 1000)} launched that day</dd>
                    )}
                  </div>
                  <div className="flex flex-col gap-2 py-6 md:px-8">
                    <dt className="text-[14px] text-[var(--ink-2)]">Day-30 survival read off what is still listed</dt>
                    <dd className="font-mono text-[clamp(2rem,3.6vw,2.75rem)] leading-none tracking-[-0.04em] text-[var(--ink-2)] line-through decoration-[var(--critical)] decoration-2">
                      {pct(naive30.rate)}
                    </dd>
                    <dd className="text-[13px] text-[var(--ink-3)]">
                      {int(naive30.alive)} of {int(naive30.listed)}, the survivors the index kept
                    </dd>
                  </div>
                  {chain30 && (
                    <div className="flex flex-col gap-2 py-6 md:pl-8">
                      <dt className="text-[14px] text-[var(--ink-2)]">Day-30 survival from launches sampled on Solana</dt>
                      <dd className="font-mono text-[clamp(2rem,3.6vw,2.75rem)] leading-none tracking-[-0.04em] text-[var(--accent)]">
                        {pct(chain30.survival.rate)}
                      </dd>
                      <dd className="text-[13px] text-[var(--ink-3)]">
                        {int(chain30.survival.alive)} of {int(chain30.survival.total)}, 95% upper bound {pct(chain30.survival.high)}
                      </dd>
                    </div>
                  )}
                </dl>
              )}
              <HowWeMeasure>
                Every launch day is saved while the pool search still lists all of it, sampled by hour and weighted by each hour&apos;s
                exact launch count, and the same saved tokens are re-scored every run. Cohorts older than a week come straight from
                Solana blocks. Drop-off measured {shortDate(bias.measuredAt.slice(0, 10))} with <code className="text-[var(--ink-1)]">npm run measure-index</code>.
              </HowWeMeasure>
            </Chapter>
          </ScrollReveal>
        )}

        {/* ── 06 Creators ── */}
        {latestChain?.creatorSplit && soldAll && creatorTotal > 0 && (
          <ScrollReveal>
            <Chapter
              n="06 — CREATORS"
              title={
                <>
                  <span className="text-[var(--accent)]">{pct(soldAll.total / creatorTotal)}</span> of creators had sold their whole
                  launch buy.
                </>
              }
              lede={`${int(creatorTotal)} pump.fun launches from ${shortDate(latestChain.launchDate)}, read straight from Solana blocks: who launched each token, what they bought, and whether they still hold it ${latestChain.ageDays} days on. Association, not cause.`}
            >
              <ul className="flex flex-col">
                {CREATOR_STATUSES.map((s) => {
                  const r = latestChain.creatorSplit![s];
                  if (!r?.total) return null;
                  const share = r.total / creatorTotal;
                  return (
                    <li key={s} className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-2 border-t border-[var(--hairline)] py-4 sm:grid-cols-[14rem_1fr_10rem]">
                      <span className="text-[15px] text-[var(--ink-1)]">{CREATOR_LABEL[s]}</span>
                      <span className="col-span-2 row-start-2 h-1.5 overflow-hidden rounded-full bg-[var(--track)] sm:col-span-1 sm:row-start-auto">
                        <span
                          className="block h-full rounded-full"
                          style={{ width: `${Math.max(1, share * 100)}%`, background: s === "sold-all" ? "var(--accent)" : "var(--ink-3)" }}
                        />
                      </span>
                      <span className="text-right font-mono text-[14px] tabular-nums text-[var(--ink-1)]">
                        {pct(share)} <span className="text-[var(--ink-3)]">· {int(r.alive)} alive</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Chapter>
          </ScrollReveal>
        )}

        {/* ── Footer: embed and credits ── */}
        <footer className="grid grid-cols-1 gap-12 border-t border-[var(--hairline)] py-[clamp(4rem,8vw,6rem)] lg:grid-cols-12">
          <div className="flex flex-col gap-5 lg:col-span-5">
            <LogoMark size={40} />
            <p className="max-w-[34ch] text-[20px] font-bold leading-[1.2] tracking-[-0.02em]">
              A coroner&apos;s report for Solana launches, updated twice a day.
            </p>
            <p className="text-[14px] text-[var(--ink-2)]">
              Data provided by{" "}
              <a className="cursor-pointer text-[var(--ink-1)] underline underline-offset-4" href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">
                CoinGecko
              </a>
              . Launches sampled from Solana.{" "}
              <Link className="cursor-pointer text-[var(--ink-1)] underline underline-offset-4" href="/report">
                Today&apos;s report and thread
              </Link>
              .
            </p>
          </div>
          {board.rows.length > 0 && (
            <div className="flex flex-col gap-4 lg:col-span-7">
              <h2 className="font-mono text-[12px] uppercase tracking-[0.14em] text-[var(--ink-2)]">Embed the chart</h2>
              <p className="max-w-[52ch] text-[14px] text-[var(--ink-2)]">
                For newsletters and blogs. It is rebuilt with every data run, so it stays current after you publish.
              </p>
              <EmbedCode />
            </div>
          )}
        </footer>
      </main>
    </PageStage>
  );
}
