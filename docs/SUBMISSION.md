# Submission pack

CoinGecko x Superteam hackathon, Long Tail: Analytics, Data & Media track.
Numbers are from the 8 Dec data run. Re-check them against the live site on the day you record and post.

- Live site: https://lpgy.ghostiemoh.com
- Repo: https://github.com/Ghostiemoh/launchpad-graveyard
- Embed: https://lpgy.ghostiemoh.com/embed
- Daily report: https://lpgy.ghostiemoh.com/report

## Form fields

**Project name.** Launchpad Graveyard

**One-liner.** How many Solana launchpad tokens still have a market 1, 7 and 30 days after launch, per launchpad, updated twice a day, with the method shown.

**Description.**
Everyone knows most memecoin launches die. Nobody published the rate for each launchpad. Launchpad Graveyard does: it tracks fixed launch cohorts from pump.fun, Raydium LaunchLab, Meteora DBC, bags.fm and smaller launchpads, re-scores them twice a day through the CoinGecko API, and publishes survival curves with 95% intervals.

The method is the main finding. CoinGecko's megafilter stops listing most dead pools after about a week, so a day-30 rate read off it only counts survivors. Done that way, pump.fun's day-30 "survival" came out at 2.7%, above its day-7 rate of 0.3%. We fix the denominator instead: we register each launch day while it's still fully listed, sample older cohorts straight from Solana blocks, and weight every rate by each hour's real launch count.

What it found:
- 84% of pump.fun's 7 Dec launches had no real market a day later. pump.fun launched 40,277 tokens that day.
- Day-1 survival ranges from 46% on Raydium LaunchLab down to 5.3% on Meteora DBC.
- Of 295 pump.fun launches from 7 Nov, sampled from the chain, none were alive at day 30 (95% upper bound 1.3%). 86% of their creators had sold their whole launch buy.

Also: look up any token's launchpad and survival odds, check every launchpad token in your wallet (read only), embed the chart, and get a daily report with a ready-to-post thread.

**How CoinGecko API is used.** `onchain/pools/megafilter` samples each launch hour per launchpad and counts each hour's launches exactly by binary search over pages. `onchain/networks/solana/tokens/multi` (with `include=top_pools`) scores tokens on liquidity, 24h volume and trades, and gives graduation from `launchpad_details`. `onchain/networks/solana/dexes` gives the launchpad ids. About 1,650 calls a run, two runs a day.

**How Solana is used.** Day-30 cohorts come from Solana blocks: `getBlock` on evenly spaced slots, pump.fun `Create`/`CreateV2` instructions parsed from the program's own logs. The create transaction names the creator and their launch buy, and `getTokenAccountsByOwner` shows whether they still hold. Survival is split by that. The wallet check reads a connected wallet's token accounts and signs nothing.

## Demo video (3 minutes)

Record at 1080p with the live site. Keep the cursor slow. Times are targets.

| Time | Screen | Voice-over |
|---|---|---|
| 0:00–0:15 | Home page, hero figure animating in | "Forty thousand tokens launched on pump.fun on 7 December. A day later, 84% of them had no real market. This is Launchpad Graveyard." |
| 0:15–0:40 | Scroll to the leaderboard | "Every Solana launchpad, side by side. Day-1 survival runs from 46% on Raydium LaunchLab down to about 5% on Meteora DBC. Each rate has its sample size and a 95% interval." |
| 0:40–1:05 | Survival curve | "This is the share still alive by age. By day 6, under 0.2% of pump.fun's 2 December launches are still trading." |
| 1:05–1:40 | Method section, megafilter drop-off table | "The hard part was the denominator. CoinGecko's megafilter quietly stops listing dead pools after about a week. Read day 30 off it and you only count survivors: pump.fun looked like 2.7% alive at day 30, higher than at day 7. So we save each launch day while it's still fully listed, re-score that fixed list through CoinGecko's token endpoint, and weight by each hour's real launch count." |
| 1:40–2:05 | Creator card | "For day 30 we went to the chain. We sampled 3,000 Solana blocks from 7 November and parsed every pump.fun create. Of 295 launches, none are alive now. And 86% of creators had already sold their entire launch buy." |
| 2:05–2:30 | Token lookup, then wallet check | "Paste any token to see its launchpad and the odds for tokens like it. Or connect a wallet, read only, and see every launchpad token you hold, scored." |
| 2:30–2:50 | `/report` page, then `/embed` | "Every day it writes a data note and a ready-to-post thread, and writers can embed the live chart." |
| 2:50–3:00 | Home page, URL on screen | "Data from the CoinGecko API, launches from Solana. lpgy.ghostiemoh.com." |

## Launch thread for X

Post from your account. Attach a screenshot of the leaderboard to tweet 1 and the creator card to tweet 3.

1.
> 84% of pump.fun tokens launched on 7 Dec had no real market a day later.
>
> I built a tracker that measures this for every Solana launchpad, twice a day:
> https://lpgy.ghostiemoh.com

2.
> Day-1 survival by launchpad:
> Raydium LaunchLab 46%
> Meteora DBC 5.3%
> pump.fun 16%
>
> Each rate comes with its sample size and a 95% interval, weighted by how many tokens launched in each hour.

3.
> Day 30: I pulled 295 pump.fun launches from 7 Nov straight from Solana blocks.
>
> Alive today: 0.
> Creators who'd sold their whole launch buy: 86%.

4.
> Why not just query old pools? Because the index stops listing dead pools after about a week. Read that way, pump.fun's day-30 survival looks like 2.7%, higher than day 7.
>
> So the tracker saves every launch day while it's complete and re-scores the same tokens.

5.
> Check your own wallet's graveyard (read only, nothing to sign) or look up any token:
> https://lpgy.ghostiemoh.com
>
> Data: @coingecko_api. Built for the @superteam hackathon.
> Code: https://github.com/Ghostiemoh/launchpad-graveyard
