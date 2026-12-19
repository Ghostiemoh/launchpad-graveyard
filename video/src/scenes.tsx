import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { C, MONO, SANS, easeOut } from "./theme";
import { Eyebrow, LogoMark, Wordmark } from "./components";

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const reveal = (t: number, at: number, dur = 0.45) => easeOut(clamp01((t - at) / dur));

/** Opening title: the mark draws itself, the wordmark settles. */
export const Intro: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / 30;
  const w = reveal(t, 0.9, 0.6);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 34, flexDirection: "column" }}>
      <div style={{ filter: "drop-shadow(0 0 40px rgba(99,239,179,0.35))" }}>
        <LogoMark size={200} draw={clamp01((t - 0.15) / 1.1)} />
      </div>
      <div style={{ opacity: w, transform: `translateY(${(1 - w) * 18}px)` }}>
        <Wordmark size={92} />
      </div>
      <div style={{ opacity: reveal(t, 1.5, 0.6) }}>
        <Eyebrow size={24} color={C.ink2}>
          Solana launchpad survival, measured hour by hour
        </Eyebrow>
      </div>
    </AbsoluteFill>
  );
};

// Deterministic order the marks die in, as on the site.
const ORDER = Array.from({ length: 100 }, (_, a) => (a * 37 + 11) % 101).filter((x) => x < 100);
const LIVING = new Set([37, 82]);
const THIRD = new Set(ORDER.filter((i) => !LIVING.has(i)).slice(0, 32));

/** 98 of 100: kinetic headline beside a field of 100 marks that turn to headstones. VO starts at `vo` seconds. */
export const Hook: React.FC<{ vo: number }> = ({ vo }) => {
  const f = useCurrentFrame();
  const t = f / 30 - vo;
  const n = Math.round(98 * easeOut(clamp01(t / 0.8)));
  const words: [string, number][] = [
    ["of every 100", 0.68],
    ["pump.fun launches", 1.53],
    ["are dead", 2.77],
    ["within a day.", 3.39],
  ];
  const third = reveal(t, 4.1, 0.5);
  const cell = 66;
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: 160, top: 120, width: 880 }}>
        <Eyebrow size={22}>401,082 pump.fun launches tracked</Eyebrow>
        <div style={{ fontFamily: SANS, fontWeight: 700, fontSize: 84, lineHeight: 1.04, letterSpacing: "-0.045em", color: C.ink1, marginTop: 28 }}>
          <span style={{ color: C.accent, fontSize: 190, display: "block", lineHeight: 0.95, marginBottom: 10, fontVariantNumeric: "tabular-nums" }}>{Math.max(0, n)}</span>
          {words.map(([w, at]) => {
            const r = reveal(t, at - 0.05, 0.4);
            return (
              <span key={w} style={{ display: "inline-block", marginRight: 22, opacity: r, transform: `translateY(${(1 - r) * 26}px)` }}>
                {w}
              </span>
            );
          })}
        </div>
        <div
          style={{
            marginTop: 44,
            fontFamily: SANS,
            fontSize: 36,
            lineHeight: 1.35,
            color: C.ink2,
            opacity: third,
            transform: `translateY(${(1 - third) * 16}px)`,
          }}
        >
          <span style={{ color: C.ink1, fontWeight: 700 }}>32%</span> never see a single hour with $100 of volume.
        </div>
      </div>
      <div style={{ position: "absolute", left: 1110, top: 200, width: cell * 10, height: cell * 10 }}>
        {Array.from({ length: 100 }, (_, i) => {
          const r = Math.floor(i / 10);
          const c = i % 10;
          const k = ORDER.indexOf(i);
          const appear = reveal(t, -0.2 + k * 0.006, 0.3);
          const living = LIVING.has(i);
          const die = living ? 0 : reveal(t, 2.95 + k * 0.012, 0.35);
          const dim = !living && THIRD.has(i) ? third : 0;
          const breathe = living ? 0.85 + 0.15 * Math.sin((f / 30) * 2.4 + i) : 1;
          return (
            <div key={i} style={{ position: "absolute", left: c * cell, top: r * cell, width: cell, height: cell, opacity: appear }}>
              <svg width={cell} height={cell} viewBox="0 0 32 32">
                <circle cx="16" cy="17" r={living ? 6.5 : 3.2 * (1 - die)} fill={C.accent} opacity={living ? breathe : 0.9} />
                {living && <circle cx="16" cy="17" r={10.5} fill="none" stroke={C.accent} strokeWidth="1.2" opacity={0.35 * breathe} />}
                {!living && (
                  <path
                    d="M9 27V15.5C9 11.36 12.13 8 16 8s7 3.36 7 7.5V27"
                    fill="none"
                    stroke={C.ink2}
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    style={{ strokeDasharray: 44, strokeDashoffset: 44 * (1 - die) }}
                    opacity={0.95 - dim * 0.6}
                  />
                )}
              </svg>
            </div>
          );
        })}
        <div style={{ position: "absolute", top: cell * 10 + 26, left: 6, fontFamily: MONO, fontSize: 18, letterSpacing: "0.14em", color: C.ink3, opacity: reveal(t, 3.6) }}>
          1 MARK = 1% · <span style={{ color: C.accent }}>GREEN</span> = STILL TRADING AFTER 24H
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** Big chapter title between acts. */
export const Chapter: React.FC<{ n: string; title: string; sub: string }> = ({ n, title, sub }) => {
  const f = useCurrentFrame();
  const t = f / 30;
  const a = reveal(t, 0.05, 0.5);
  const b = reveal(t, 0.3, 0.5);
  const line = reveal(t, 0.15, 0.8);
  return (
    <AbsoluteFill style={{ justifyContent: "center", paddingLeft: 200 }}>
      <Eyebrow size={24}>{n}</Eyebrow>
      <div style={{ height: 2, width: 520 * line, background: `linear-gradient(90deg, ${C.accent}, transparent)`, margin: "26px 0 30px" }} />
      <div style={{ fontFamily: SANS, fontWeight: 700, fontSize: 132, letterSpacing: "-0.045em", lineHeight: 1, color: C.ink1, opacity: a, transform: `translateY(${(1 - a) * 30}px)` }}>
        {title}
      </div>
      <div style={{ fontFamily: SANS, fontSize: 40, color: C.ink2, marginTop: 30, opacity: b, transform: `translateY(${(1 - b) * 20}px)` }}>{sub}</div>
    </AbsoluteFill>
  );
};

const Stat: React.FC<{ show: number; children: React.ReactNode; label: string; accent?: boolean; strike?: number; dim?: number }> = ({
  show,
  children,
  label,
  accent,
  strike = 0,
  dim = 0,
}) => (
  <div style={{ width: 480, opacity: show * (1 - dim * 0.45), transform: `translateY(${(1 - show) * 30}px)` }}>
    <div style={{ position: "relative", display: "inline-block" }}>
      <div
        style={{
          fontFamily: SANS,
          fontWeight: 700,
          fontSize: 150,
          letterSpacing: "-0.05em",
          lineHeight: 1,
          color: accent ? C.accent : C.ink1,
          textShadow: accent ? "0 0 60px rgba(99,239,179,0.45)" : undefined,
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {children}
      </div>
      <div style={{ position: "absolute", left: -8, top: "52%", height: 8, borderRadius: 4, width: `${strike * 104}%`, background: "#E5675A" }} />
    </div>
    <div style={{ fontFamily: SANS, fontSize: 32, lineHeight: 1.3, color: C.ink2, marginTop: 22, width: 430 }}>{label}</div>
  </div>
);

/** The denominator problem: what the index lists vs what really launched. `vo` maps local time to VO time. */
export const IndexLies: React.FC<{ voAt0: number }> = ({ voAt0 }) => {
  const f = useCurrentFrame();
  const t = f / 30 + voAt0;
  const c199 = Math.round(199 * easeOut(clamp01((t - 8.8) / 0.7)));
  const bar = reveal(t, 11.6, 1.2);
  const zero = reveal(t, 18.5, 0.5);
  return (
    <AbsoluteFill style={{ paddingLeft: 160, paddingTop: 150 }}>
      <div style={{ opacity: reveal(t, 6.2) }}>
        <Eyebrow size={22}>pump.fun · one launch day, 30 days later</Eyebrow>
        <div style={{ fontFamily: SANS, fontWeight: 700, fontSize: 72, letterSpacing: "-0.04em", color: C.ink1, marginTop: 20 }}>
          What the index shows <span style={{ color: C.ink3 }}>vs.</span> what launched
        </div>
      </div>
      <div style={{ display: "flex", gap: 70, marginTop: 90 }}>
        <Stat show={reveal(t, 8.7)} label="tokens the pool search still lists">
          {c199}
        </Stat>
        <Stat show={reveal(t, 13.65)} label="look alive if you score only those" strike={reveal(t, 15.1, 0.6)} dim={reveal(t, 15.1, 0.6)}>
          1.0%
        </Stat>
        <Stat show={zero} accent label="alive, sampled straight from Solana blocks">
          0<span style={{ fontSize: 70, color: C.ink2, letterSpacing: "-0.02em" }}> / 295</span>
        </Stat>
      </div>
      <div style={{ marginTop: 80, width: 1600, opacity: reveal(t, 11.5) }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontFamily: MONO, fontSize: 20, letterSpacing: "0.1em", color: C.ink3, marginBottom: 14 }}>
          <span>
            <span style={{ color: C.accent }}>■</span> LISTED: 199
          </span>
          <span>LAUNCHED THAT DAY: ~41,000</span>
        </div>
        <div style={{ height: 22, borderRadius: 11, background: "rgba(241,246,244,0.06)", overflow: "hidden", position: "relative" }}>
          <div style={{ position: "absolute", inset: 0, width: `${bar * 100}%`, background: "rgba(241,246,244,0.16)" }} />
          <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${Math.max(0.5, (199 / 41000) * 100) * bar}%`, background: C.accent, boxShadow: `0 0 20px ${C.accent}` }} />
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** The fix: every launch hour saved while it is complete, then followed forward. */
export const SaveHours: React.FC<{ voAt0: number }> = ({ voAt0 }) => {
  const f = useCurrentFrame();
  const t = f / 30 + voAt0;
  const days = 10;
  const hours = 24;
  const cw = 52;
  const ch = 26;
  const follow = reveal(t, 23.8, 0.9);
  return (
    <AbsoluteFill style={{ paddingLeft: 160, paddingTop: 150 }}>
      <Eyebrow size={22}>The fix</Eyebrow>
      <div style={{ fontFamily: SANS, fontWeight: 700, fontSize: 80, letterSpacing: "-0.04em", lineHeight: 1.05, color: C.ink1, marginTop: 20, width: 1500 }}>
        Save every launch hour <span style={{ color: C.accent }}>while it&rsquo;s complete.</span>
      </div>
      <div style={{ position: "relative", marginTop: 70, display: "grid", gridTemplateColumns: `repeat(${hours}, ${cw}px)`, gap: 10 }}>
        {Array.from({ length: days * hours }, (_, i) => {
          const d = Math.floor(i / hours);
          const h = i % hours;
          const at = 21.0 + (d * hours + h) * 0.0085;
          const on = reveal(t, at, 0.25);
          return (
            <div
              key={i}
              style={{
                width: cw,
                height: ch,
                borderRadius: 6,
                background: on > 0.01 ? `rgba(99,239,179,${0.12 + 0.55 * on * (h % 3 === 0 ? 1 : 0.7)})` : "rgba(241,246,244,0.05)",
                boxShadow: on > 0.9 && h === 23 ? `0 0 16px rgba(99,239,179,0.6)` : undefined,
              }}
            />
          );
        })}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 24, marginTop: 50, opacity: follow, transform: `translateX(${(1 - follow) * -30}px)` }}>
        <div style={{ height: 2, width: 360 * follow, background: `linear-gradient(90deg, transparent, ${C.accent})` }} />
        <div style={{ fontFamily: SANS, fontSize: 44, color: C.ink1 }}>then follow the same tokens forward</div>
      </div>
      <div style={{ position: "absolute", left: 160, bottom: 150, fontFamily: MONO, fontSize: 18, letterSpacing: "0.14em", color: C.ink3, opacity: reveal(t, 21.5) }}>
        EACH BLOCK = ONE LAUNCH HOUR · 10 DAYS SHOWN
      </div>
    </AbsoluteFill>
  );
};

/** Closing card with the URL and credits. */
export const Outro: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / 30;
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 26, opacity: reveal(t, 0.1, 0.5) }}>
        <LogoMark size={110} draw={clamp01(t / 1.1)} />
        <Wordmark size={84} />
      </div>
      <div
        style={{
          fontFamily: MONO,
          fontSize: 58,
          color: C.accent,
          marginTop: 56,
          letterSpacing: "0.02em",
          textShadow: "0 0 50px rgba(99,239,179,0.4)",
          opacity: reveal(t, 0.9),
          transform: `translateY(${(1 - reveal(t, 0.9)) * 20}px)`,
        }}
      >
        lpgy.ghostiemoh.com
      </div>
      <div style={{ fontFamily: SANS, fontSize: 34, color: C.ink2, marginTop: 40, opacity: reveal(t, 1.6) }}>
        Data from the CoinGecko API · Launches sampled from Solana
      </div>
      <div style={{ marginTop: 70, opacity: reveal(t, 2.3) }}>
        <Eyebrow size={20} color={C.ink3}>
          Open source · github.com/Ghostiemoh/launchpad-graveyard
        </Eyebrow>
      </div>
    </AbsoluteFill>
  );
};
