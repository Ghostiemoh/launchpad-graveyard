import React from "react";
import { AbsoluteFill } from "remotion";
import { Backdrop, Eyebrow, LogoMark, Wordmark } from "./components";
import { IndexLies } from "./scenes";
import { C, MONO, SANS } from "./theme";

/** Static share cards for the launch thread on X. */

const Footer: React.FC = () => (
  <div style={{ position: "absolute", left: 120, right: 120, bottom: 70, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
    <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
      <LogoMark size={52} />
      <Wordmark size={36} />
    </div>
    <div style={{ fontFamily: MONO, fontSize: 26, color: C.accent }}>lpgy.ghostiemoh.com</div>
  </div>
);

const Frame: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <AbsoluteFill>
    <Backdrop />
    {children}
    <Footer />
  </AbsoluteFill>
);

const ROWS: [string, number][] = [
  ["Raydium LaunchLab", 3.3],
  ["pump.fun", 2.2],
  ["Bags.fm", 1.8],
  ["Meteora DBC", 0.86],
  ["letsbonk", 0.21],
];

export const Card24h: React.FC = () => (
  <Frame>
    <div style={{ position: "absolute", left: 120, top: 100 }}>
      <Eyebrow size={24}>Solana launchpads · 24 hours after launch</Eyebrow>
      <div style={{ fontFamily: SANS, fontWeight: 700, fontSize: 84, letterSpacing: "-0.04em", color: C.ink1, marginTop: 22 }}>
        Still trading a day later
      </div>
    </div>
    <div style={{ position: "absolute", left: 120, right: 120, top: 330, display: "flex", flexDirection: "column", gap: 34 }}>
      {ROWS.map(([name, v], i) => (
        <div key={name} style={{ display: "flex", alignItems: "center", gap: 36 }}>
          <div style={{ width: 430, fontFamily: SANS, fontSize: 44, color: i === 0 ? C.ink1 : C.ink2 }}>{name}</div>
          <div style={{ flex: 1, height: 44, borderRadius: 12, background: "rgba(241,246,244,0.05)", position: "relative" }}>
            <div
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                bottom: 0,
                width: `${(v / 3.5) * 100}%`,
                minWidth: 10,
                borderRadius: 12,
                background: i === 0 ? C.accent : "rgba(99,239,179,0.55)",
                boxShadow: i === 0 ? "0 0 30px rgba(99,239,179,0.45)" : undefined,
              }}
            />
          </div>
          <div style={{ width: 190, textAlign: "right", fontFamily: SANS, fontWeight: 700, fontSize: 56, letterSpacing: "-0.03em", color: i === 0 ? C.accent : C.ink1 }}>
            {v}%
          </div>
        </div>
      ))}
    </div>
    <div style={{ position: "absolute", left: 120, top: 860, fontFamily: MONO, fontSize: 20, letterSpacing: "0.08em", color: C.ink3 }}>
      HOURLY OHLCV FROM COINGECKO · 7,000 SAMPLED TOKENS · 10 LAUNCH DAYS · WEIGHTED BY LAUNCHES PER HOUR
    </div>
  </Frame>
);

/** The "index lies" scene, fully revealed, as a still. */
export const CardIndex: React.FC = () => (
  <Frame>
    <IndexLies voAt0={21} />
  </Frame>
);

const Big: React.FC<{ value: string; label: string; accent?: boolean }> = ({ value, label, accent }) => (
  <div style={{ width: 760 }}>
    <div
      style={{
        fontFamily: SANS,
        fontWeight: 700,
        fontSize: 220,
        lineHeight: 1,
        letterSpacing: "-0.05em",
        color: accent ? C.accent : C.ink1,
        textShadow: accent ? "0 0 70px rgba(99,239,179,0.45)" : undefined,
      }}
    >
      {value}
    </div>
    <div style={{ fontFamily: SANS, fontSize: 42, lineHeight: 1.3, color: C.ink2, marginTop: 26 }}>{label}</div>
  </div>
);

export const CardGrad: React.FC = () => (
  <Frame>
    <div style={{ position: "absolute", left: 120, top: 100 }}>
      <Eyebrow size={24}>Does graduating help?</Eyebrow>
    </div>
    <div style={{ position: "absolute", left: 120, right: 120, top: 290, display: "flex", justifyContent: "space-between" }}>
      <Big value="21×" accent label="pump.fun graduates are this much likelier to still be alive at days 3 to 11." />
      <div style={{ width: 1, background: C.hairline }} />
      <div style={{ display: "flex", flexDirection: "column", gap: 50, width: 700 }}>
        <div>
          <div style={{ fontFamily: SANS, fontWeight: 700, fontSize: 120, lineHeight: 1, letterSpacing: "-0.05em", color: C.ink1 }}>86%</div>
          <div style={{ fontFamily: SANS, fontSize: 36, color: C.ink2, marginTop: 14 }}>of Meteora DBC launches &ldquo;graduate&rdquo;.</div>
        </div>
        <div>
          <div style={{ fontFamily: SANS, fontWeight: 700, fontSize: 120, lineHeight: 1, letterSpacing: "-0.05em", color: C.ink1 }}>96%</div>
          <div style={{ fontFamily: SANS, fontSize: 36, color: C.ink2, marginTop: 14 }}>of those graduates sit in pools worth under $100.</div>
        </div>
      </div>
    </div>
  </Frame>
);

const Fact: React.FC<{ k: string; v: string }> = ({ k, v }) => (
  <div style={{ display: "flex", justifyContent: "space-between", padding: "22px 0", borderTop: `1px solid ${C.hairline}`, fontFamily: SANS, fontSize: 34 }}>
    <span style={{ color: C.ink2 }}>{k}</span>
    <span style={{ color: C.ink1 }}>{v}</span>
  </div>
);

/** $Melanie's death certificate, figures from the live /t page on 13 Dec. */
export const CardCert: React.FC = () => (
  <Frame>
    <div style={{ position: "absolute", left: 120, top: 100, width: 820 }}>
      <Eyebrow size={24}>Death certificate</Eyebrow>
      <div style={{ fontFamily: SANS, fontWeight: 700, fontSize: 150, letterSpacing: "-0.05em", lineHeight: 1, color: C.ink1, marginTop: 30 }}>$Melanie</div>
      <div style={{ fontFamily: SANS, fontSize: 56, color: C.ink1, marginTop: 40, lineHeight: 1.15 }}>
        Traded for <span style={{ color: C.accent, fontWeight: 700 }}>under an hour</span>,
        <br />
        then nothing.
      </div>
      <div style={{ fontFamily: SANS, fontSize: 36, color: C.ink2, marginTop: 30 }}>Still outlived 87% of pump.fun launches.</div>
    </div>
    <div
      style={{
        position: "absolute",
        right: 120,
        top: 150,
        width: 720,
        padding: "0 40px 8px",
        clipPath: "inset(1px 0 0 0 round 28px)",
        borderRadius: 28,
        background: "rgba(13,20,18,0.85)",
        border: `1px solid ${C.hairline}`,
        boxShadow: "0 40px 100px rgba(0,0,0,0.5)",
      }}
    >
      <Fact k="Launchpad" v="pump.fun" />
      <Fact k="Launched" v="3 Dec, 02:02 UTC" />
      <Fact k="Last hour with $100+" v="3 Dec, 02:00 UTC" />
      <Fact k="Busiest hour" v="$4,510" />
      <Fact k="Volume over its life" v="$4,520" />
      <Fact k="Graduated" v="No" />
    </div>
    <div style={{ position: "absolute", right: 120, top: 760, width: 720, fontFamily: MONO, fontSize: 20, letterSpacing: "0.08em", color: C.ink3, lineHeight: 1.6 }}>
      ANY LAUNCHPAD TOKEN · DATA: COINGECKO
    </div>
  </Frame>
);
