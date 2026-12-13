# Launchpad Graveyard

How many Solana launchpad tokens still have a market one, three, seven and thirty days after launch?

**Live:** https://lpgy.ghostiemoh.com

Launchpad Graveyard tracks fixed launch cohorts from pump.fun, Meteora DBC, Raydium LaunchLab, bags.fm and smaller launchpads, re-scores them twice a day, and measures how many hours each launch kept trading from CoinGecko's hourly pool data. The headline on 12 Dec 2026, from about 7,000 sampled tokens over 10 launch days: 98% of pump.fun launches stop trading within 24 hours, only 11% still trade an hour after launch, and 32% never have a single hour with $100 of volume.

Built for the CoinGecko x Superteam hackathon, Long Tail: Analytics, Data & Media track.

![Home page: 98 of every 100 pump.fun launches are dead within a day, beside a graveyard of 100 marks](docs/screenshots/home.png)

| | |
|---|---|
| ![Chapter 01: most launches are gone before their first hour ends](docs/screenshots/lifespans.png) | ![Chapter 05: most launch survival numbers are wrong, because the pool search drops dead pools at day 7](docs/screenshots/method.png) |

![Chapter 04: graduates against every other launch, by launchpad](docs/screenshots/graduation.png)

## What counts as alive

A token is alive if, across its pools, it had at least 10 trades and $500 of volume in the past 24 hours and holds at least $1,000 of liquidity. Activity matters more than liquidity here: a dead token can still sit on $10k of liquidity with zero trades, and a busy pump.fun bonding curve can hold under $1.5k.

## Why the method is unusual

The obvious approach is wrong. CoinGecko's onchain megafilter lists every new pool for about a week, then stops listing most dead ones. We measured pump.fun pools found per launch hour:

| Pool age | 72h | 108h | 156h | 168h | 180h | 14 days | 30 days |
|---|---|---|---|---|---|---|---|
| Pools found | 1,199 | 3,022 | 2,200 | 402 | 194 | 25 | 5 |

So any day-7 or day-30 survival rate read straight off megafilter only counts survivors, and it looks far healthier than it is. Launchpad Graveyard fixes the denominator two ways:

1. **Registry.** Each run saves a sample of every finished UTC launch day while it is under 150 hours old (still fully listed), per launch hour, together with each hour's exact launch count. Later runs re-score that saved list, which never changes.
2. **Chain sampling.** Cohorts older than the registry come straight from Solana blocks: blocks spread evenly across the launch day, pump.fun create instructions pulled out of them, then every token scored through CoinGecko.

Survival is hour-weighted (stratified sampling). Without it, a burst like letsbonk's 600 launches in two hours on 2 Dec would count the same as a quiet hour.

The site shows this measurement itself, in "Why most launch survival numbers are wrong". `npm run measure-index` counts the pools megafilter still lists for one launch hour at every age from 1 to 30 days, and scores what is left the way a naive study would. Measured 9 Dec: one pump.fun launch hour has about 1,900 pools listed at day 6 and 244 at day 7. For a launch day 30 days ago, 199 pump.fun tokens are still listed out of about 41,000 launched, and 1.0% of those "survive", against 0 of 295 sampled from Solana blocks.

## How long launches last

"Alive at day 1" depends on when you look: the same 7 Dec pump.fun cohort read 15.8% alive at one run and 2.2% twelve hours later, because the 24-hour trading window covers a different part of each token's life. So the headline comes from lifespans instead.

`npm run lifespans` samples up to 8 tokens from every launch hour of every saved launch day and reads each token's hourly OHLCV across its launch pool and deepest pools. A token is trading in an hour with at least $100 of volume, and is gone once 24 hours pass without one. Its lifespan runs from launch to the end of its last such hour. Tokens not yet dead count up to the end of their last active hour (censored), and survival by hour is a Kaplan-Meier estimate weighted by each hour's real launch count. Dead tokens are saved and never fetched again; only live ones are re-checked each run.

## Hold or exit

For anyone holding a launchpad token that is still trading: of tokens from the same launchpad that had traded at least as long, the share still trading 24 hours later. It reads the token's own hourly OHLCV to find how long it has traded and how many hours it has been quiet, then takes S(age + 24h) / S(hours traded) from the weighted Kaplan-Meier curve built from the saved lifespans. The page says how many sampled tokens are behind the number and greys it out under 20.

The pattern on 12 Dec data: a pump.fun token still trading an hour after launch has about a 1 in 6 chance of trading a day later. One that has traded for 6 hours is at about 43%, and one that has traded for a full day is at about 60%. It's a base rate from past launches, not a forecast for one token.

## Graduation

On pump.fun, graduates 3 to 11 days old are about 21 times likelier to still be alive than other launches (4 of 236 against 10 of 12,581, as of 13 Dec). On Meteora DBC, 86% of launches "graduate", but 96% of those graduates sit in pools holding under $100: the creator sets the bar, and bots fill it.

## Design

An editorial data story, not a dashboard: every chapter leads with its finding as a sentence, and the hero turns the headline number into a graveyard of 100 marks. Palette (Ectoplasm), type (Space Grotesk + Space Mono) and the headstone mark are in [`brand.md`](brand.md); users, personality and principles in [`.impeccable.md`](.impeccable.md); motion tokens in [`docs/MOTION.md`](docs/MOTION.md). Text passes WCAG AA, touch targets are at least 44px, and everything moves only when reduced motion is off.

## Pages

- `/` the headline, lifespans by launchpad, wallet check, hold-or-exit lookup with odds by hours traded, survival by day, graduation, the method finding, creator behaviour and an embed
- `/t/<mint>` for a live token, its hold-or-exit odds for the next 24 hours; for a dead one, its death certificate: launchpad, launch, last real hour, busiest hour, and how its life ranks against its launchpad. Has its own share image.
- `/w/<address>` a wallet's launchpad graveyard with its own share image
- `/report` the daily data note and a ready-to-post X thread
- `/embed` the survival chart for newsletters

## How CoinGecko API is used

| Endpoint | Used for |
|---|---|
| `GET /onchain/pools/megafilter` (`networks=solana`, `dexes`, `pool_created_hour_min/max`, `include=base_token`) | Sampling each launch hour per launchpad, and counting each hour's launches exactly by binary search over pages |
| `GET /onchain/networks/solana/tokens/multi/{addresses}?include=top_pools` | Scoring tokens: total liquidity, 24h volume, 24h trades from top pools, and `launchpad_details` for graduation |
| `GET /onchain/networks/solana/pools/{pool}/ohlcv/hour` | Lifespans: every sampled token's hourly volume across its pools, to find its last hour of real trading. Also each token's hold-or-exit odds and death certificate. |
| `GET /onchain/networks/solana/tokens/{mint}/pools` | Token lookup, wallet check and death certificates: a token's launchpad, launch time and every pool |
| `GET /onchain/networks/solana/dexes` | Finding launchpad DEX ids (pump-fun, meteora-dbc, raydium-launchlab, bags-fm, letsbonk-fun, moonshot, moonit, boop-fun, heaven) |

Notes from building it: fresh tokens can return `null` token-level liquidity and volume while their pools have the numbers, so the parser falls back to summing top pools. Tokens CoinGecko doesn't return are counted as dead, never dropped. CoinGecko data is attributed on every page, chart, embed and share card.

## How Solana is used

- **Launch denominators from the chain.** `getBlock` (transaction version 1) on evenly spaced slots across a launch day. A launch is a `Create` or `CreateV2` logged by the pump.fun program itself (the parser tracks the CPI stack), and the new mint is the non-quote mint that gains a balance. Vanity suffixes aren't assumed: plenty of launches don't end in `pump`.
- **Creator behaviour.** The fee payer of the create transaction is the creator, and their balance right after it is the launch buy. `getTokenAccountsByOwner` shows whether they still hold, sold part, or sold out, and survival is split by that.
- **Checked and dropped:** mint and freeze authority. None of 485 sampled tokens across 7 launchpads had a live authority, because every launchpad revokes both at launch, so it can't explain survival.

## Run it

Needs Node 24 and a CoinGecko API key (Analyst plan or above, since megafilter and token data are Analyst endpoints).

```bash
npm ci
cp .env.example .env        # then put your key in COINGECKO_API_KEY
npm test                    # unit tests (vitest)
npm run collect             # register launch days and re-score cohorts into data/
npm run dev                 # site on http://localhost:3000
```

Day-30 chain sample (slow on the public RPC; set `RPC_URL` to a faster endpoint if you have one):

```bash
LAUNCH_DATE=2026-11-07 BLOCKS=3000 npm run sample-chain
```

Other scripts: `npm run lifespans` (hourly lifespans, also run by the scheduled job), `npm run measure-index` (the megafilter drop-off, about 1,000 calls), `npm run smoke` (checks the parser against live data with no key, through the GeckoTerminal public API) and `npm run finalize-chain` (re-scores an existing chain cohort).

## How it runs in production

`.github/workflows/collect.yml` runs at 05:47 and 17:47 UTC: tests, collect, lifespans, report, then commits `data/`. Each data commit rebuilds the site, so the page, the `/embed` chart and the share card stay current. The API key is a GitHub Actions secret and never reaches the browser.

## Project layout

```
scripts/       collect, lifespans, measure-index, report, sample-chain, finalize-chain, smoke
src/lib/       survival rule and intervals, registry, hour strata, megafilter client,
               lifespans (OHLCV, Kaplan-Meier), index bias, graduation, certificates,
               Solana block sampling, creator behaviour, wallet check, board (page data)
src/app/       page, /t/<mint>, /w/<address>, /report, /embed, share images, API routes
data/registry  saved launch cohorts (the fixed denominators)
data/lifespans per-token lifespans for each saved launch day
data/chain     chain-sampled cohorts
data/method.json  the megafilter drop-off measurement
docs/SCOPE.md  the plan, findings and method in detail
```

## Built from 1 Dec 2026

Everything in this repo was built during the hackathon, starting 7 Dec 2026.

Data provided by [CoinGecko](https://www.coingecko.com/en/api).
