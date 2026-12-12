# Launchpad Graveyard: scope

Entry for the CoinGecko x Superteam hackathon, Long Tail: Analytics, Data & Media track.
Working name: **Launchpad Graveyard**. Written 7 Dec 2026, revised 9 Dec after reading the listing. Live at https://lpgy.ghostiemoh.com.

## Deadlines

| Date (2026) | What |
|---|---|
| 12 Dec, 23:59 UTC | Last day to claim the free Analyst key (done) |
| 15 Dec | End of the build window. No separate submission time is published, so treat 15 Dec as the deadline and submit on 14 Dec. |
| 22 Dec | Winners announced |
| 31 Dec | Free Analyst access ends. The collector stops after that unless the key is replaced. |

## What the listing asks (read 9 Dec)

Source: the Superteam Earn listing "Long Tail: Analytics, Data & Media with CoinGecko Data".

- **Prizes for this track:** 5 places. 1st $3,000, 2nd $2,000, 3rd $1,250 (each plus a year of CoinGecko Lite); 4th and 5th a year of Analyst. Places can go unawarded. About 281 submissions so far.
- **Lens:** "is the insight original and accurate, and would people share it?"
- **Judging, no weights given:** usefulness (would someone use it next week), CoinGecko data at work (drives the product, used well), execution (works end to end, a judge can run it from the README), Solana integration (onchain data, wallets, payments, programs, Actions or Blinks), design and demo (clear UX, clear 3-minute story).
- **Submit:** live app link, public repo, demo video up to 3 minutes, README with setup steps, `.env.example`, "How CoinGecko API is used", "How Solana is used", **2 to 4 screenshots or GIFs**, and what was built from 1 Dec.
- **Disqualifying:** no working build, CoinGecko mentioned without real use, a Builder Kit recipe with a new skin, leaked keys, fabricated results.
- **Attribution:** CoinGecko data attributed wherever it is shown.

**The catch.** The listing's first example idea is our project: "Launchpad survival study: follow every token from launch, show how many keep real liquidity after 7 and 30 days, by launchpad, as a live dashboard", with megafilter, pool OHLCV and pools by category as the data. So a survival leaderboard alone is the baseline every entry on this idea will have. We have to go clearly past it, and say so in the demo.

**Where we're already past it.** The listing's own suggested method (megafilter by pool creation time) gives a survivorship-biased day-7 and day-30 rate, and we can show it. Fixed registry cohorts, hour-weighted intervals, chain-sampled day-30 cohorts and the creator split are all beyond the brief.

**Where we're short (9 Dec review).**

| Gap | Why it costs us |
|---|---|
| The method barely appears on the site | The "index lies" finding is our strongest proof of accuracy and originality, and judges never see it |
| No pool OHLCV | The listing names it. Without it we only know alive or dead at day 1, 3, 7 and 30, not how long a token lasted |
| Graduation is collected but not shown | Free insight left on the table |
| Creator split only at day 30, where everything is dead | The card can't say whether creator behaviour predicts survival |
| Nothing shareable per person | The share card is generic. "Would people share it" needs something personal |
| README has no screenshots | A listed requirement |
| No trend over time | The daily report repeats the same kind of fact each day |

## The question it answers

> Of the tokens launched on each Solana launchpad, how many still have a real market 1, 7 and 30 days later?

Everyone knows most launches die. Nobody publishes the rate for each launchpad, updated daily, with the method shown. The headline we want people to screenshot is something like "X% of pump.fun tokens are dead by day 7, against Y% on launchpad Z".

The track lens asks whether the insight is original, accurate and shareable. That means the method page matters as much as the charts.

## Who uses it

- Traders choosing which launchpad's new tokens are worth watching
- Writers and researchers who need a citable survival number (we give them an embeddable chart)
- Launchpad teams comparing themselves with rivals

## How survival is measured

**Cohort.** All tokens whose first pool on a launchpad was created in a given UTC day.

**Alive at age N.** A token is alive at day N if, across its pools, it had at least 10 trades and $500 of volume in the past 24h and holds at least $1,000 of liquidity. The site shows the thresholds and the user can change them. (Day 1 change: the first draft used a $5,000 liquidity bar, but a busy pump.fun bonding curve pool was holding about $1,500, so liquidity alone misreads live tokens.)

**Graduation, for free.** The token batch endpoint returns `launchpad_details` (graduation %, completed, completed_at, migrated pool). So each cohort also gets a graduation rate, and we can compare graduates against non-graduates.

**Follow the token, not the pool.** A pump.fun token that graduates moves its liquidity to a new pool (PumpSwap or Raydium) and the bonding curve pool goes dead. If we scored pools, every graduate would count as a death. So we take the launch pool's base token and score that token's total liquidity across all its pools.

**Sampling.** Megafilter returns 20 pools per page and only sorts newest first. pump.fun launches tens of thousands of tokens a day, so counting every one is out. For each launchpad and each UTC launch day we query its 24 hours as one-hour windows using `pool_created_hour_min/max` and take the first 3 pages (60 launches) of each. Each hour also gets its exact launch count, found by binary search over pages (about 8 calls an hour for pump.fun). Survival is the hour-weighted average of the per-hour rates (stratified sampling), with a 95% interval from Agresti-adjusted per-hour variance and a finite-population correction. The site shows the weighted rate, the sample size and the number of launches it stands for.

Why the weighting matters: letsbonk launched 1,029 tokens on 2 Dec, and 600 of them came in two consecutive hours. With a flat 60-per-hour cap, those two hours counted the same as hours with 2 launches.

**Megafilter drops dead pools after about a week (found 7 Dec).** The first draft assumed that querying pools created 7 or 30 days ago would give a fair cohort. It doesn't. Pools found in one hour window, for pump.fun:

| Pool age | 72h | 108h | 156h | 168h | 180h | 14d | 30d |
|---|---|---|---|---|---|---|---|
| Pools found | 1,199 | 3,022 | 2,200 | 402 | 194 | 25 | 5 |

Meteora DBC drops the same way (about 100 an hour at day 3, 3 at day 7). To check the cause, we took pump.fun tokens created about 300 hours ago straight from Solana blocks (`getBlock`, create instruction on the pump.fun program). Megafilter no longer listed them, but `tokens/multi` still returned both, and both were dead. So after about 160 hours megafilter keeps the survivors and drops the dead. Any day-7 or day-30 rate read off megafilter is survivorship-biased. The first live run showed it: pump.fun day-30 "survival" of 2.7% against 0.3% at day 7.

**Revised method: register launches while they're still listed, then re-score them.**

1. **Registry.** Each run samples launches aged 0 to 6 days from megafilter (still complete then) and saves the token lists to `data/registry/<launch-date>/<launchpad>.json`. This list is the fixed denominator for that cohort.
2. **Re-score.** Each run looks up every registered token through `tokens/multi`, which still returns tokens that megafilter has dropped, and scores it at its current age. Day 1 and day 3 rates are available at once. Day 7 rates start arriving tomorrow, because launches from 1 Dec are still listed today.
3. **Day 30 needs a different source.** We can't wait 30 days. Options are in "Open decision" below.

Rule of thumb for the site: only publish a rate whose denominator came from the registry or from the chain, never from an old megafilter query.

**Hour labels drifted on long runs (found 9 Dec).** The collector computed a launch day's 24 windows from one timestamp at the start of a run, but megafilter measures age when each request arrives. The first run registered five days at once, so later queries were up to about two hours off: a token created at 02:02 UTC sits in saved "hour 0". Each saved day is still 24 consecutive one-hour windows with exact counts, so its rates hold, but it spans roughly 22:00 to 22:00, not midnight to midnight. Windows are now computed at query time and new files carry `alignedHours: true`; the report names clock hours only for those.

**Lifespans need "last seen trading" censoring (found 12 Dec).** A token not yet dead was first counted as trading up to its age, so one quiet since hour 2 and measured at hour 20 got 20 hours. Once daily runs always included yesterday's launch day, pump.fun's share still trading at 24 hours rose from 1.9% to 9.9%. Such tokens now count only up to the end of their last active hour.

**Hourly data for dead pools disappears after about a week (found 12 Dec).** Re-measuring every token for that fix turned old launch days into "never traded" (2 Dec pump.fun: 96%, against 44% when first measured). So lifespans must be captured while launches are young, like the registry itself, and dead tokens are never re-measured. Caveat: 2 Dec was first measured at 7 days old, so its "never traded" share (44%, against 27 to 34% for later days) is probably inflated by the same decay.

**"Day 1" depends on the hour you look (found 9 Dec).** The alive rule uses a trailing 24-hour window, so a cohort read 11 to 35 hours after launch counts most tokens' first burst and one read 24 to 48 hours after doesn't. The same 7 Dec pump.fun cohort read 15.8% alive at 11:06 and 2.2% at 23:42 the next day. The headline now comes from lifespans (share still trading 24 hours after launch), which are measured at a fixed age.

**Day 30, resolved 7 Dec.** Chain sampling, option (a): pump.fun launches from 7 Nov sampled from 2,993 Solana blocks on the public RPC, 295 launches, scored through `tokens/multi`. 0 alive at day 30 (95% upper bound 1.3%). Other launchpads stay at days 1 to 7 from the registry.

## Data plan (CoinGecko, Analyst key)

| Need | Endpoint | Notes |
|---|---|---|
| Launchpad DEX ids | `GET /onchain/networks/solana/dexes` | Fixed 7 Dec: pump-fun, letsbonk-fun, raydium-launchlab, meteora-dbc, bags-fm, boop-fun, moonshot, moonit, heaven |
| Launch cohorts | `GET /onchain/pools/megafilter?networks=solana&dexes=<id>&pool_created_hour_min&max&sort=pool_created_at_desc&include=base_token` | Analyst+. `dexes` only works with a single network. |
| Token liquidity across pools | `GET /onchain/networks/solana/tokens/multi/{addresses}?include=top_pools` | Batch of up to 30. Total reserve, 24h volume and `launchpad_details`; trade counts from top pools. |
| Lifespans (v2) | `GET /onchain/networks/solana/tokens/{mint}/pools` then `GET .../pools/{pool}/ohlcv/hour?limit=1000` | For a stratified sample of each registry cohort. Checked 9 Dec: only hours with trades come back, so the last hour with real volume is the moment of death. A graduate's later pools (PumpSwap) count too. |
| Holder decay (stretch) | `GET .../tokens/{addr}/holders_chart?days=30` | Beta, Analyst+. Holder count over time for surviving tokens. |

**Call budget.** 6 launchpads x 3 cohort ages x 24 windows x up to 3 pages comes to about 1,300 megafilter calls per run. Add about 150 token batch calls and 200 OHLCV calls, so roughly 1,650 a run. Two runs a day for 25 days is about 82k calls, well inside the 500k credits. Every call costs 1 credit. We stay under 500 requests a minute with a simple rate limiter.

## Solana integration

The listing requires it, and judges score it.

1. **Chain-sampled denominators (built).** Day-30 cohorts come from Solana blocks, not from an index that drops dead tokens. See "Revised method" above.
2. **~~Onchain safety check~~ (dropped 7 Dec).** We checked mint and freeze authority with `getMultipleAccounts` on 485 registry tokens across 7 launchpads (2 Dec launches). None had a live mint or freeze authority, because every launchpad revokes both at launch. A factor that never varies can't explain survival.
3. **Creator behaviour (built for day 30; v2 extends it).** The create transaction names the creator (fee payer) and their launch buy, and `getTokenAccountsByOwner` shows whether they still hold. At day 30 every group is dead, so v2 runs the same check on registry cohorts aged 1 to 7 days, where survival still varies.
4. **Wallet check (built).** Connect Phantom, Solflare or another Wallet Standard wallet, or paste an address. Read only, nothing is signed.

## Product

A static Next.js site that reads JSON written by a scheduled collector. The FAQ says a static site with caching is fine.

```
collector (Node/TS, GitHub Actions cron, every 12h)
  -> megafilter + token batch + OHLCV + Solana RPC
  -> data/cohorts/YYYY-MM-DD.json  (committed to the repo)
site (Next.js static export on Vercel)
  -> reads data/*.json at build time, rebuilds after each collector run
```

The API key lives only in GitHub Actions secrets and is never shipped to the browser.

**Pages**

1. **Leaderboard (home).** Day 1, 7 and 30 survival for each launchpad, with sample size and interval. One big headline stat at the top.
2. **Survival curve.** Share alive against token age for each launchpad on one chart. This is the main chart people will share.
3. **Cohort explorer.** Pick a day and a launchpad to see the token list with alive or dead status, liquidity and authority flags. Each token links to its CoinGecko/GeckoTerminal page.
4. **Decay chart.** Median price and volume against hours since launch.
5. **Method.** Definitions, thresholds, sampling, caveats.
6. **Embed and share.** An iframe chart for writers that stays current, and an OG image card that carries the headline stat for X.

CoinGecko attribution goes on every chart, following their attribution guide. Design follows the workspace rules: glass panels, spring motion, `cursor: pointer` on everything clickable.

## Out of scope

- Live WebSocket streaming
- Trading signals or anything that tells people what to buy
- Every Solana DEX. Launchpads only.
- AI-written weekly notes. Only if days 7 and 8 have spare time.

## v2 plan (9 to 15 Dec)

The first plan (7 to 14 Dec) is done apart from the parts below. Pages that were planned and dropped: the cohort explorer (the token lookup and wallet check cover the same need) and the median-price decay chart (replaced by lifespans, which answer the question better).

**1. Show the method on the site.** A "Why most survival numbers are wrong" section: the megafilter drop-off by pool age, and the day-30 rate read off megafilter (2.7%) next to the rate from fixed cohorts (0%). Done when a judge who never opens the README sees the finding.

**2. Lifespans from pool OHLCV (the headline upgrade).** For a stratified sample of each registry cohort (up to 10 tokens per launch hour), read every pool's hourly OHLCV and find the last hour with at least $100 of volume. A token is dead once 24 hours pass with no such hour. Tokens still trading are censored at the time of measurement, so the curve is a Kaplan-Meier estimate in hours, not days. Output: median lifespan per launchpad ("half of pump.fun launches stop trading within N hours"), a survival-by-hour curve and each sampled token's lifespan. About 2 calls a token, so roughly 1,000 to 3,000 calls a run.

**3. Graduation and trends.** Graduation rate per launchpad and survival of graduates against everyone else, from data we already collect. A small trend per launchpad of daily launches and day-1 survival, from `data/history.jsonl`.

**4. Personal and shareable.** A page per token at `/t/<mint>` with a "death certificate" share image: launchpad, born, last real trade, hours lived, peak hourly volume. A wallet result share image: launchpad tokens held, how many are dead, value left in them. Share-to-X buttons on both.

**5. Creator behaviour at days 1 to 7.** Run the creator check on registry cohorts so the creator card can compare survival between creators who held and creators who sold out.

**6. Submission.** README with 2 to 4 screenshots, the method, the lifespan section and an updated "How CoinGecko API is used". Demo video and thread from `docs/SUBMISSION.md`.

| Date | Work |
|---|---|
| Wed 9 | Scope (this). Method section. Graduation and trends. |
| Thu 10 | Lifespan collector, Kaplan-Meier, tests. First run. |
| Fri 11 | Lifespan section on the site and in the daily report. Token page and death certificate. |
| Sat 12 | Wallet share image. Creator check on registry cohorts. |
| Sun 13 | README screenshots, attribution pass, numbers check against the data, full repo gate. |
| Mon 14 | Video, thread, submit. |
| Tue 15 | Spare. |

Repo gate before submitting: `vitest` + `lint` + `build` all green, and no keys anywhere in git history.
## Risks

| Risk | Plan |
|---|---|
| Launchpad DEX ids are missing or merged | Launch with the ids that exist. Name the gaps on the method page. |
| Token batch endpoint lacks 24h trades | Fall back to each token's pools endpoint (more calls, still in budget) |
| Sampling bias inside an hour window | Take pages evenly through each window. Show intervals. Write it up on the method page. |
| 281+ rival entries, several on this exact idea | Go past the listing's own example: lifespans in hours, fixed cohorts, the "index lies" finding, personal share cards |
| Analyst access ends 31 Dec | Judging ends 22 Dec, so the live site stays current through judging |

## Things to confirm on day 1

1. ~~Solana launchpad DEX ids~~ Done: pump-fun, letsbonk-fun, raydium-launchlab, meteora-dbc, bags-fm, boop-fun, moonshot, moonit, heaven (see `src/lib/launchpads.ts`)
2. ~~Token batch fields~~ Done: total liquidity, 24h volume, launchpad_details. Trade counts come from `include=top_pools`.
3. ~~Megafilter page limit inside a one-hour window~~ Done: launch counts by binary search over pages
4. ~~Public Solana RPC enough?~~ Yes for chain sampling at about 3,000 blocks per cohort day, slowly
