# Launchpad Graveyard

How many Solana launchpad tokens still have a market one, three, seven and thirty days after launch?

**Live:** https://lpgy.ghostiemoh.com

Launchpad Graveyard tracks fixed launch cohorts from pump.fun, Meteora DBC, Raydium LaunchLab, bags.fm and smaller launchpads, re-scores them twice a day, and publishes survival curves with confidence intervals. The headline on 7 Dec 2026: about 87% of pump.fun launches have no real market one day after launch, and about 99.7% have none by day five.

Built for the CoinGecko x Superteam hackathon, Long Tail: Analytics, Data & Media track.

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

## How CoinGecko API is used

| Endpoint | Used for |
|---|---|
| `GET /onchain/pools/megafilter` (`networks=solana`, `dexes`, `pool_created_hour_min/max`, `include=base_token`) | Sampling each launch hour per launchpad, and counting each hour's launches exactly by binary search over pages |
| `GET /onchain/networks/solana/tokens/multi/{addresses}?include=top_pools` | Scoring tokens: total liquidity, 24h volume, 24h trades from top pools, and `launchpad_details` for graduation |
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

Other scripts: `npm run smoke` checks the parser against live data with no key (GeckoTerminal public API), and `npm run finalize-chain` re-scores an existing chain cohort.

## How it runs in production

`.github/workflows/collect.yml` runs at 00:15 and 12:15 UTC: tests, collect, then commits `data/`. Each data commit rebuilds the site, so the page, the `/embed` chart and the share card stay current. The API key is a GitHub Actions secret and never reaches the browser.

## Project layout

```
scripts/       collect, sample-chain, finalize-chain, smoke
src/lib/       survival rule and intervals, registry, hour strata, megafilter client,
               Solana block sampling, creator behaviour, board (page data)
src/app/       page, /embed, opengraph-image
data/registry  saved launch cohorts (the fixed denominators)
data/chain     chain-sampled cohorts
docs/SCOPE.md  the plan, findings and method in detail
```

## Built from 1 Dec 2026

Everything in this repo was built during the hackathon, starting 7 Dec 2026.

Data provided by [CoinGecko](https://www.coingecko.com/en/api).
