# Submission pack

CoinGecko x Superteam hackathon, Long Tail: Analytics, Data & Media track.
Numbers are from the 12 Dec runs. The data updates twice a day, so check every figure against the live site on the day you record and post.

- Live site: https://lpgy.ghostiemoh.com
- Repo: https://github.com/Ghostiemoh/launchpad-graveyard
- Embed: https://lpgy.ghostiemoh.com/embed
- Daily report: https://lpgy.ghostiemoh.com/report
- Example death certificate: https://lpgy.ghostiemoh.com/t/<mint> (pick a token you can show)

## Form fields

**Project name.** Launchpad Graveyard

**One-liner.** Holding a Solana launchpad token? See the odds it's still trading tomorrow, from how long thousands of launches on the same launchpad actually kept trading, measured hour by hour from CoinGecko data.

**Description.**
Everyone knows most memecoin launches die. Nobody published how fast, per launchpad, with a method you can check. Launchpad Graveyard does.

It saves a sample of every launch hour on pump.fun, Raydium LaunchLab, Meteora DBC, Bags.fm and smaller launchpads while CoinGecko still lists them all, with each hour's exact launch count. Then it reads each sampled token's hourly pool OHLCV to find its last hour of real trading. Survival by hour is a Kaplan-Meier estimate weighted by launches per hour, so tokens still trading count correctly.

What it found:
- 98% of pump.fun launches stop trading within 24 hours. Only 11% still trade an hour after launch, and 32% never have a single hour with $100 of volume.
- Raydium LaunchLab lasts best: 3.3% still trading at 24 hours, against 0.86% on Meteora DBC and 0.21% on letsbonk.
- Graduating helps on pump.fun: graduates 3 to 11 days old are about 21 times likelier to still be alive. On Meteora DBC "graduation" means little: 86% graduate, and 96% of those sit in pools holding under $100.
- The obvious way to study old launches is wrong. CoinGecko's megafilter stops listing most dead pools at day 7: for a pump.fun launch day 30 days ago it lists 199 tokens out of about 41,000 launched. Read that way, day-30 survival looks like 1.0%. Launches sampled straight from Solana blocks say 0 of 295.

For traders: paste a token you hold. If it's still trading, you get the share of tokens from the same launchpad that had traded at least as long and were still trading a day later, with how many tokens back that number. A pump.fun token still trading an hour after launch has about a 1 in 6 chance of trading tomorrow; after a full day of trading it's about 60%. If it's dead, you get its death certificate (born, last real trade, hours lived, how its life ranks on its launchpad), or check a wallet to see which of its launchpad tokens are dead. Both have shareable cards. Writers get an embeddable chart and a daily data note with a ready-to-post thread.

**How CoinGecko API is used.** `onchain/pools/megafilter` samples each launch hour per launchpad and counts each hour's launches exactly by binary search over pages; the same endpoint measures how fast it drops dead pools. `onchain/networks/solana/pools/{pool}/ohlcv/hour` gives every sampled token's hourly volume, which is where lifespans come from. `onchain/networks/solana/tokens/multi` (with `include=top_pools`) scores liquidity, volume, trades and graduation. `onchain/networks/solana/tokens/{mint}/pools` powers the token lookup, death certificates and wallet check.

**How Solana is used.** Day-30 cohorts come straight from Solana blocks: `getBlock` on evenly spaced slots, pump.fun `Create` instructions parsed from the program's own logs. The create transaction names the creator and their launch buy, and `getTokenAccountsByOwner` shows whether they still hold. The wallet check connects any Wallet Standard wallet (Phantom, Solflare and others) or takes an address, reads its token accounts, and signs nothing.

## Demo video (3 minutes)

Record at 1080p on the live site. Keep the cursor slow. Times are targets.

| Time | Screen | Voice-over |
|---|---|---|
| 0:00–0:15 | Home page loads: the 98 rolls up and the graveyard settles, 98 headstones and 2 green marks | "98 of every 100 pump.fun launches are dead within a day. A third never have a single hour with a hundred dollars of volume. This is Launchpad Graveyard." |
| 0:15–0:45 | Lifespan chart, then hover 1h and 24h | "Every launchpad, hour by hour, from CoinGecko's hourly pool data. An hour after launch, about one in nine pump.fun tokens is still trading. A day later, two in a hundred. Raydium LaunchLab lasts longest; letsbonk and Meteora DBC go quietest." |
| 0:45–1:20 | Method section, the drop-off chart and the three stats | "The hard part was the denominator. CoinGecko's pool search quietly stops listing dead pools at day seven. For a launch day thirty days ago it lists 199 pump.fun tokens out of about 41,000. Score those and you get 1% alive. Sample the launches from Solana blocks instead and you get zero of 295. So we save every launch hour while it's complete and follow the same tokens." |
| 1:20–1:45 | Chapter 04, graduation | "Does graduating help? On pump.fun, yes: graduates are about 21 times likelier to survive. On Meteora DBC, 86% 'graduate', and nearly all of them into pools worth a few dollars." |
| 1:45–2:20 | Hold-or-exit table, then paste a live token and open its page | "Holding one? Paste it. This token has traded for six hours. Of pump.fun tokens that lasted that long, a bit over 4 in 10 were still trading a day later, and here's how many tokens that's based on. Paste a dead one and you get its death certificate instead." |
| 2:20–2:45 | Wallet check, then the wallet graveyard page | "Or connect a wallet, read only, and see which of your launchpad tokens are already dead, and how much is still sitting in them." |
| 2:45–3:00 | `/report`, then home page with the URL | "It updates twice a day and writes its own daily thread. Data from the CoinGecko API, launches from Solana. lpgy.ghostiemoh.com." |

## Launch thread for X

Post from your account. Attach the lifespan chart to tweet 1, the drop-off chart to tweet 3, and a death certificate card to tweet 5.

1.
> 98% of pump.fun launches stop trading within 24 hours.
>
> A third never have a single hour with $100 of volume.
>
> I measured it hour by hour for every Solana launchpad:
> https://lpgy.ghostiemoh.com

2.
> Still trading 24 hours after launch:
> Raydium LaunchLab 3.3%
> pump.fun 2.2%
> Bags.fm 1.8%
> Meteora DBC 0.86%
> letsbonk 0.21%
>
> From hourly OHLCV of 7,000 sampled tokens over 10 launch days, weighted by how many launched each hour.

3.
> Why not just query old pools?
>
> Because the index stops listing dead pools at day 7. For a pump.fun launch day 30 days ago it lists 199 tokens out of ~41,000. Read that way, day-30 survival looks like 1%.
>
> Sampled straight from Solana blocks: 0 of 295.

4.
> Graduating helps on pump.fun: graduates are ~21x likelier to still be alive at days 3 to 11.
>
> On Meteora DBC, 86% of launches "graduate". 96% of those graduates sit in pools worth under $100.

5.
> Get a death certificate for any token, or check which of your wallet's launchpad tokens are already dead (read only, nothing to sign):
> https://lpgy.ghostiemoh.com
>
> Data: @coingecko_api. Built for the @superteam hackathon.
> Code: https://github.com/Ghostiemoh/launchpad-graveyard
