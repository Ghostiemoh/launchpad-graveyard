# Brand — Launchpad Graveyard

How long Solana launchpad tokens actually keep trading, measured hour by hour from CoinGecko data.

Category: infra / data · Mood: technical · Reference: the CoinGecko Builder Kit (for confidence, not its colours). Set up with the brand-design skill on 13 Dec 2026; design direction in `.impeccable.md`, motion in `docs/MOTION.md`.

## Palette — Ectoplasm

Ghost-green on graphite: the graveyard's own glow. Dark only; the audience trades at night on dark tools.

### Seeds

| Role | OKLCH | Hex |
|---|---|---|
| bg-base (`--plane`) | `oklch(0.135 0.008 170)` | `#060908` |
| bg-elevated (`--surface`) | `oklch(0.185 0.012 170)` | `#0D1412` |
| primary (`--accent`) | `oklch(0.86 0.15 162)` | `#63EFB3` |
| primary-soft (`--accent-soft`) | `oklch(0.92 0.09 162)` | `#AEF8D2` |
| fg-base (`--ink-1`) | `oklch(0.97 0.006 170)` | `#F1F6F4` |

### Tokens (applied in `src/app/globals.css`)

| Token | Value | Use |
|---|---|---|
| `--plane` | `oklch(0.135 0.008 170)` | Page |
| `--surface` | `oklch(0.185 0.012 170)` | Panels holding a tool or chart |
| `--raised` | `oklch(0.205 0.014 170)` | Popovers |
| `--ink-1` | `oklch(0.97 0.006 170)` | Text |
| `--ink-2` | `oklch(0.7 0.012 170)` | Secondary text |
| `--ink-3` | `oklch(0.6 0.012 170)` | Small labels, table headers |
| `--accent` | `oklch(0.86 0.15 162)` | The one accent: alive, key figures, primary action |
| `--accent-soft` | `oklch(0.92 0.09 162)` | Highlighted figures in tables |
| `--on-accent` | `oklch(0.15 0.02 165)` | Text on accent |
| `--hairline` | `oklch(0.97 0.006 170 / 0.08)` | Dividers and borders |
| `--critical` | `#eb6263` | Errors, the struck-through wrong number |
| `--series-1…6` | categorical | One colour per launchpad in charts, never the accent's job |

### Contrast check (WCAG AA)

| Pair | Ratio |
|---|---|
| `--ink-1` on `--plane` | 18.4:1 |
| `--ink-2` on `--plane` / `--surface` | 7.5:1 / 7.0:1 |
| `--ink-3` on `--plane` / `--surface` | 5.1:1 / 4.7:1 |
| `--accent` on `--plane` | 13.9:1 |
| `--on-accent` on `--accent` | 13.6:1 |

## Typography — Space Grotesk + Space Mono

Chosen from the typography preview over impeccable's reflex-font warning; used with intent: Space Grotesk for all text, bold and tight for display; Space Mono only for figures and short uppercase labels.

| Role | Setting |
|---|---|
| Display (hero) | Space Grotesk 700, `clamp(2.6rem, 5.2vw, 4.75rem)`, leading 0.96, tracking −0.045em, balanced wrap |
| Chapter title | Space Grotesk 700, `clamp(1.75rem, 3.2vw, 2.75rem)`, leading 1.02, tracking −0.035em |
| Body | Space Grotesk 400, 16–17px, leading 1.7, max 46–68ch |
| Figures | Space Mono 400, tabular |
| Labels | Space Mono 400, 11–12px, uppercase, tracking 0.12–0.16em |

Wired via `next/font` in `src/app/layout.tsx`. Share images use bundled files in `src/assets/fonts` (SIL OFL).

## Gradients (not used)

No gradient text, no gradient fills. The only gradients are the faint ambient glows behind the page (accent at 4.5–10% alpha).

## Mark

A headstone whose epitaph is a price line that spikes once and flatlines. `LogoMark` / `Logo` in `src/components/Logo.tsx`, favicon `src/app/icon.svg`, board `docs/brand-mark.png`.

## Tone and voice

Technical, unsentimental, a little dark-humoured: a coroner's report for memecoins. State the finding as a plain sentence with the number in it, then show the evidence. No hype, no advice.

### Words to use

dead, alive, still trading, launched, lasted, sampled, measured, headstone

### Words to avoid

moon, gem, alpha, revolutionary, seamless, unleash, "next-gen", anything that tells people what to buy

### Voice example

"98 of every 100 pump.fun launches are dead within a day." Then: "Measured hour by hour from CoinGecko pool data."

## Usage dos and don'ts

- Do keep the accent to about 10% of any screen. Green means alive.
- Do put tools and charts in a panel; put everything else on the page with hairlines and space.
- Do lead every section with its finding as a sentence.
- Don't add a second accent, gradient text, glows on everything, or blur on scrolling content.
- Don't repeat the big-number-plus-label hero; numbers live inside sentences.

## How the rest of the toolchain uses this file

Design skills read `brand.md` for palette and type, `.impeccable.md` for users, personality and principles, and `docs/MOTION.md` for motion tokens. Change tokens in `globals.css` and record them here.
