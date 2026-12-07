# Launchpad Graveyard: scope

Entry for the CoinGecko x Superteam hackathon, Long Tail: Analytics, Data & Media track.
Working name: **Launchpad Graveyard**. Written 7 Dec 2026.

## Deadlines

| Date (2026) | What |
|---|---|
| 12 Dec, 23:59 UTC | Last day to claim the free Analyst key. You have to fill in this form yourself. |
| ~15 Dec | Our submit target, one day before the listing closes (about 16 Dec) |
| 22 Dec | Winners announced |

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

Why the weighting matters: letsbonk launched 1,029 tokens on 2 Dec, and 600 of them came in two hours (02:00 and 03:00 UTC). With a flat 60-per-hour cap, those two hours counted the same as hours with 2 launches.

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

**Open decision: day 30.** (a) Sample pump.fun launches from Solana blocks around 30 days ago, then score them through `tokens/multi`. This gives an unbiased sample and real Solana integration, but the public RPC manages about 1 block every 2 seconds and only about 1 block in 15 has a launch, so about 300 launches takes 2 to 3 hours per cohort day. A free RPC key (Helius or similar) would cut that to minutes. pump.fun only, unless we add other launchpads' program ids. (b) Drop day 30 and report days 1, 3 and 7, plus a day-14 point from the registry if time allows.

## Data plan (CoinGecko, Analyst key)

| Need | Endpoint | Notes |
|---|---|---|
| Launchpad DEX ids | `GET /onchain/networks/solana/dexes` | Only `pump-fun` is confirmed so far. On day 1, check ids for PumpSwap, LaunchLab/LetsBonk, Meteora DBC, Moonshot, Believe, Boop. |
| Launch cohorts | `GET /onchain/pools/megafilter?networks=solana&dexes=<id>&pool_created_hour_min&max&sort=pool_created_at_desc&include=base_token` | Analyst+. `dexes` only works with a single network. |
| Token liquidity across pools | `GET /onchain/networks/solana/tokens/multi/{addresses}` | Batch of up to 30 tokens per call. **Check on day 1** that the response has total reserve and 24h trades. If it doesn't, fall back to each token's pools endpoint. |
| Decay curves | `GET /onchain/networks/solana/pools/{pool}/ohlcv/hour?limit=1000` | For a sample of each cohort. Plots median price and volume against hours since launch. |
| Holder decay (stretch) | `GET .../tokens/{addr}/holders_chart?days=30` | Beta, Analyst+. Holder count over time for surviving tokens. |

**Call budget.** 6 launchpads x 3 cohort ages x 24 windows x up to 3 pages comes to about 1,300 megafilter calls per run. Add about 150 token batch calls and 200 OHLCV calls, so roughly 1,650 a run. Two runs a day for 25 days is about 82k calls, well inside the 500k credits. Every call costs 1 credit. We stay under 500 requests a minute with a simple rate limiter.

## Solana integration

The listing requires it, and judges score it. Two pieces:

1. **Chain-sampled denominators (core, built).** Old cohorts come from Solana blocks, not from an index that drops dead tokens. See "Revised method" above.
2. **~~Onchain safety check~~ (dropped 7 Dec).** We checked mint and freeze authority with `getMultipleAccounts` on 485 registry tokens across 7 launchpads (2 Dec launches). None had a live mint or freeze authority, because every launchpad revokes both at launch. A factor that never varies can't explain survival.
3. **Creator behaviour (proposed replacement).** The create transaction names the creator (fee payer) and their launch buy. One `getTokenAccountsByOwner` call later shows whether they still hold. Split survival by "creator still holds" vs "creator sold out". Works on chain-sampled cohorts, where we already read the create transaction.
4. **Wallet check-in (stretch).** Connect a Solana wallet and see which of your held tokens fall in a dead cohort. Read only, so nothing gets signed.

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

## Day-by-day plan (8 days)

| Day | Date | Work | Done when |
|---|---|---|---|
| 1 | Mon 7 | Claim the Analyst key (you). Scaffold the repo. Use the free Demo key to pull the DEX id list. Write the metric functions test-first (alive rule, cohort windows, interval). | Tests pass. Launchpad id list is fixed. |
| 2 | Tue 8 | Collector: megafilter windowing, token batching, rate limiter, JSON output. First real run once the key arrives. | One cohort file per launchpad on disk |
| 3 | Wed 9 | Solana RPC authority checks. OHLCV decay sampling. GitHub Actions cron. | Two scheduled runs land without errors |
| 4 | Thu 10 | Site: leaderboard and survival curve | Home page renders real data |
| 5 | Fri 11 | Cohort explorer, decay chart, method page | All pages live on Vercel |
| 6 | Sat 12 | Embed route and OG share card. Wallet check-in if on track. **Key form closes tonight.** | Embed works on a test page |
| 7 | Sun 13 | README (setup, `.env.example`, "How CoinGecko API is used", "How Solana is used", screenshots), attribution pass, find the real headline stat | A judge can run it from the README |
| 8 | Mon 14 | 3-minute demo video, X thread tagging @coingecko_api and @superteam, submit | Submitted, with a day spare |

Repo gate before submitting: `vitest` + `lint` + `build` all green, and no keys anywhere in git history.

## Risks

| Risk | Plan |
|---|---|
| Analyst key takes days to arrive | Build against the Demo key and fixtures. Megafilter is the only blocker. Claim the key today. |
| Launchpad DEX ids are missing or merged | Launch with the ids that exist. Name the gaps on the method page. |
| Token batch endpoint lacks 24h trades | Fall back to each token's pools endpoint (more calls, still in budget) |
| Sampling bias inside an hour window | Take pages evenly through each window. Show intervals. Write it up on the method page. |
| 201+ rival entries | We win on a sharp, checkable number and a clean method page, not on feature count |

## Things to confirm on day 1

1. ~~Solana launchpad DEX ids~~ Done: pump-fun, letsbonk-fun, raydium-launchlab, meteora-dbc, bags-fm, boop-fun, moonshot, moonit, heaven (see `src/lib/launchpads.ts`)
2. ~~Token batch fields~~ Done: total liquidity, 24h volume, launchpad_details. Trade counts come from `include=top_pools`.
3. Megafilter page limit inside a one-hour window (needs the Analyst key)
4. Whether Solana RPC public endpoints are enough or a free Helius key is needed
