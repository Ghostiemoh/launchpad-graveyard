import React from "react";
import { AbsoluteFill, Sequence, staticFile } from "remotion";
import { Audio } from "@remotion/media";
import { Backdrop, BrowserClip, Callout, Cap, Captions, Fade } from "./components";
import { Chapter, Hook, IndexLies, Intro, Outro, SaveHours } from "./scenes";
import { s } from "./theme";

/** One block on the timeline, in seconds. */
const At: React.FC<{ a: number; b: number; name: string; children: React.ReactNode; fade?: boolean }> = ({ a, b, name, children, fade = true }) => (
  <Sequence name={name} from={s(a)} durationInFrames={s(b - a)}>
    {fade ? <Fade>{children}</Fade> : children}
  </Sequence>
);

const Vo: React.FC<{ file: string; at: number; from?: number; to?: number }> = ({ file, at, from, to }) => (
  <Sequence name={`VO ${file}${from !== undefined ? ` ${from}s` : ""}`} from={s(at)}>
    <Audio src={staticFile(`vo/${file}.mp3`)} trimBefore={from !== undefined ? s(from) : undefined} trimAfter={to !== undefined ? s(to) : undefined} />
  </Sequence>
);

const Cc: React.FC<{ at: number; caps: Cap[] }> = ({ at, caps }) => (
  <Sequence name="Captions" from={s(at)}>
    <Captions caps={caps} offset={0} />
  </Sequence>
);

// Voice-over start times on the master timeline (seconds).
const V = { hook: 3.2, life: 16.4, method: 35.6, grad: 62.1, lookA: 76.8, lookB: 81.0, dead: 93.0, wallet: 98.3, outro: 114.0 };

export const DEMO_SECONDS = 124.5;

export const Demo: React.FC = () => (
  <AbsoluteFill>
    <Backdrop />

    {/* Visuals */}
    <At a={0} b={3.3} name="Intro">
      <Intro />
    </At>
    <At a={3.0} b={10.7} name="Hook">
      <Hook vo={V.hook - 3.0} />
    </At>
    <At a={10.5} b={16.1} name="Home">
      <BrowserClip src="clips/home.mp4" url="lpgy.ghostiemoh.com" zoom={{ from: 1.14, to: 1.2, ox: 50, oy: 38 }} />
    </At>
    <At a={15.9} b={33.0} name="Lifespans">
      <BrowserClip src="clips/lifespans.mp4" url="lpgy.ghostiemoh.com/#lifespans" trimBefore={s(2.6)} label="01 · Lifespans" zoom={{ from: 1.22, to: 1.28, ox: 42, oy: 62 }} />
      <Callout at={s(7.3)} until={s(10.9)} label="1 hour after launch" value="11%" sub="of pump.fun tokens still trading" />
      <Callout at={s(11.1)} until={s(13.8)} label="24 hours after launch" value="2.2%" sub="of pump.fun tokens still trading" />
      <Callout at={s(13.95)} until={s(16.6)} label="Longest-lived at 24h" value="3.3%" sub="Raydium LaunchLab. letsbonk: 0.21%" />
    </At>
    <At a={32.8} b={35.5} name="Chapter: method">
      <Chapter n="02 · Method" title="The index lies." sub="Why most launch survival numbers are wrong" />
    </At>
    <At a={35.4} b={41.9} name="Method clip">
      <BrowserClip src="clips/method.mp4" url="lpgy.ghostiemoh.com/#method" trimBefore={s(1.6)} label="02 · Method" zoom={{ from: 1.2, to: 1.26, ox: 45, oy: 45 }} />
      <Callout at={s(2.4)} until={s(6.3)} label="CoinGecko pool search" value="Day 7" sub="when dead pools stop being listed" />
    </At>
    <At a={41.7} b={56.6} name="Index lies">
      <IndexLies voAt0={41.7 - V.method} />
    </At>
    <At a={56.4} b={61.9} name="Save hours">
      <SaveHours voAt0={56.4 - V.method} />
    </At>
    <At a={61.7} b={74.6} name="Graduation">
      <BrowserClip src="clips/graduation.mp4" url="lpgy.ghostiemoh.com/#graduation" trimBefore={s(2.4)} label="03 · Graduation" zoom={{ from: 1.2, to: 1.26, ox: 45, oy: 25 }} />
      <Callout at={s(4.3)} until={s(6.9)} label="pump.fun graduates" value="21×" sub="likelier to survive than tokens that never graduate" />
      <Callout at={s(7.0)} until={s(12.4)} label="Meteora DBC" value="86%" sub="of launches graduate, mostly into pools worth a few dollars" />
    </At>
    <At a={74.4} b={76.7} name="Chapter: check">
      <Chapter n="04 · Check yours" title="Is your bag in the ground?" sub="Paste a token or a wallet. Nothing to sign." />
    </At>
    <At a={76.5} b={92.9} name="Lookup">
      <BrowserClip src="clips/lookup.mp4" url="lpgy.ghostiemoh.com" trimBefore={s(0.8)} rate={1.6} label="04 · Hold or exit" zoom={{ from: 1.22, to: 1.27, ox: 50, oy: 45 }} />
    </At>
    <At a={92.7} b={98.1} name="Death certificate">
      <BrowserClip src="clips/certificate.mp4" url="lpgy.ghostiemoh.com/t/FwPM…pump" trimBefore={s(1.2)} label="04 · Death certificate" zoom={{ from: 1.3, to: 1.36, ox: 50, oy: 35 }} />
    </At>
    <At a={97.9} b={109.4} name="Wallet check">
      <BrowserClip src="clips/wallet.mp4" url="lpgy.ghostiemoh.com/#check" trimBefore={s(0.5)} rate={1.5} label="04 · Wallet graveyard" zoom={{ from: 1.22, to: 1.28, ox: 50, oy: 50 }} />
      <Callout at={s(6.6)} until={s(11.0)} label="This wallet" value="20 of 22" sub="launchpad tokens already dead, about $2,860 still in them" />
    </At>
    <At a={109.2} b={113.6} name="Wallet page">
      <BrowserClip src="clips/walletpage.mp4" url="lpgy.ghostiemoh.com/w/8egw…7Gev" trimBefore={s(1.5)} label="04 · Shareable receipt" zoom={{ from: 1.3, to: 1.36, ox: 50, oy: 30 }} />
    </At>
    <At a={113.4} b={116.9} name="Report">
      <BrowserClip src="clips/report.mp4" url="lpgy.ghostiemoh.com/report" trimBefore={s(1.5)} label="05 · Daily report" zoom={{ from: 1.24, to: 1.3, ox: 50, oy: 30 }} />
    </At>
    <At a={116.7} b={DEMO_SECONDS} name="Outro">
      <Outro />
    </At>

    {/* Music bed: up in the open and close, tucked under the voice elsewhere */}
    <Audio
      src={staticFile("music/bed.mp3")}
      volume={(f) => {
        const t = f / 30;
        const lift = (a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));
        const intro = 0.34 - 0.22 * lift(2.4, 3.4);
        const outro = 0.12 + 0.2 * lift(121.0, 122.2);
        const end = 1 - lift(DEMO_SECONDS - 2.2, DEMO_SECONDS);
        return (t < 60 ? intro : outro) * end;
      }}
    />

    {/* Voice-over, Muhammad (cloned voice) */}
    <Vo file="01" at={V.hook} />
    <Vo file="02" at={V.life} />
    <Vo file="03" at={V.method} />
    <Vo file="04" at={V.grad} />
    <Vo file="05" at={V.lookA} to={2.2} />
    <Vo file="05" at={V.lookB} from={2.2} to={6.8} />
    <Vo file="05" at={V.dead} from={6.85} />
    <Vo file="06" at={V.wallet} />
    <Vo file="07" at={V.outro} />

    {/* Captions (the hook and outro already show their words on screen) */}
    <Cc at={V.life} caps={[[0, 2.95, "It tracks every Solana launchpad, hour by hour,"], [3.0, 5.2, "using CoinGecko's hourly pool data."], [5.26, 9.86, "One hour after launch, about 1 in 9 pump.fun tokens is still trading."], [9.88, 11.4, "A day later, 2 in 100."], [11.46, 13.32, "Raydium LaunchLab lasts the longest."], [13.37, 15.6, "letsbonk and Meteora go quiet fastest."]]} />
    <Cc at={V.method} caps={[[0, 1.76, "The hard part was the denominator."], [1.93, 6.1, "CoinGecko's pool search quietly stops listing dead pools after about a week."], [6.3, 10.95, "For a launch day a month ago, it shows 199 pump.fun tokens,"], [11.0, 12.72, "out of roughly 41,000."], [12.83, 15.0, "Score those, and 1% look alive."], [15.12, 18.08, "Sample the launches straight from Solana blocks instead,"], [18.11, 20.84, "and it's 0 out of 295."], [20.9, 23.76, "So I save every launch hour while it's still complete,"], [23.79, 25.73, "and follow the same tokens forward."]]} />
    <Cc at={V.grad} caps={[[0, 1.33, "Does graduating help?"], [1.77, 3.62, "On pump.fun, yes."], [3.89, 6.45, "Graduates are about 21× likelier to survive."], [6.5, 8.79, "On Meteora, most launches graduate,"], [8.81, 11.98, "and nearly all of them into pools worth a few dollars."]]} />
    <Cc at={V.lookA} caps={[[0, 0.93, "Holding a token?"], [1.44, 2.09, "Paste it in."]]} />
    <Cc at={V.lookB - 2.2} caps={[[2.26, 4.19, "You get its odds of still trading tomorrow,"], [4.21, 6.72, "based on every token that lived as long as yours."]]} />
    <Cc at={V.dead - 6.85} caps={[[6.9, 9.58, "Paste a dead one, and you get its death certificate,"], [9.75, 10.73, "ready to share."]]} />
    <Cc at={V.wallet} caps={[[0, 1.1, "Or connect a wallet."], [1.22, 2.76, "Read only, nothing to sign."], [2.91, 5.74, "See which of your launchpad tokens are already buried,"], [5.77, 7.62, "and what's still sitting in them."]]} />
    <Cc at={V.outro} caps={[[0, 2.61, "It updates twice a day, and writes its own daily report."]]} />
  </AbsoluteFill>
);
