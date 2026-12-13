import { ImageResponse } from "next/og";
import { int, pct } from "@/lib/format";
import { loadLifespans } from "@/lib/load";
import { brandFonts, OG } from "@/lib/ogFont";

export const alt = "98 of every 100 pump.fun launches are dead within a day: Launchpad Graveyard, from CoinGecko data";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Same headstone and living dot as the site's hero graveyard. */
function Mark({ alive }: { alive: boolean }) {
  return alive ? (
    <svg width="34" height="40" viewBox="0 0 24 28">
      <circle cx="12" cy="15" r="9.5" fill="none" stroke={OG.accent} strokeWidth="1.25" opacity="0.45" />
      <circle cx="12" cy="15" r="6.5" fill={OG.accent} />
    </svg>
  ) : (
    <svg width="34" height="40" viewBox="0 0 24 28">
      <path d="M5 26V11.5C5 7.36 8.13 4 12 4s7 3.36 7 7.5V26" fill="none" stroke={OG.ink3} strokeWidth="1.75" strokeLinecap="round" />
      <path d="M3 26h18" stroke={OG.ink3} strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

export default async function Image() {
  const [life, fonts] = await Promise.all([loadLifespans(), brandFonts()]);
  const pump = life?.launchpads.find((l) => l.launchpad === "pump-fun");
  const dead = pump ? Math.round((1 - pump.at.h24) * 100) : 98;
  const living = new Set([37, 82, 14, 66, 51].slice(0, 100 - dead));

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: OG.glow, color: OG.ink1, fontFamily: "Space Grotesk", padding: "64px 72px" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 640 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 26, fontWeight: 700, letterSpacing: -0.5 }}>
            <svg width="40" height="40" viewBox="0 0 32 32" fill="none">
              <path d="M7 28V13.5C7 8.25 11.03 4 16 4s9 4.25 9 9.5V28" stroke={OG.ink1} strokeWidth="2.25" strokeLinecap="round" />
              <path d="M4 28h24" stroke={OG.ink1} strokeWidth="2.25" strokeLinecap="round" />
              <path d="M10.25 21h2.75l2.25-8.75 2.5 8.75h4" stroke={OG.accent} strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <div style={{ display: "flex" }}>
              Launchpad&nbsp;<span style={{ color: OG.accent }}>Graveyard</span>
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            <div style={{ display: "flex", flexDirection: "column", fontSize: 58, fontWeight: 700, lineHeight: 1.04, letterSpacing: -2.2 }}>
              <div style={{ display: "flex" }}>
                <span style={{ color: OG.accent }}>{dead}</span>&nbsp;of every 100
              </div>
              <div style={{ display: "flex" }}>pump.fun launches are</div>
              <div style={{ display: "flex" }}>dead within a day.</div>
            </div>
            {pump && (
              <div style={{ display: "flex", fontSize: 22, color: OG.ink2 }}>
                {`${pct(pump.neverActive)} never trade $100 in an hour. ${int(pump.population)} tracked.`}
              </div>
            )}
          </div>
          <div style={{ display: "flex", fontFamily: "Space Mono", fontSize: 17, letterSpacing: 2, color: OG.ink3 }}>
            DATA: COINGECKO · LAUNCHES FROM SOLANA
          </div>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", width: 420, marginLeft: "auto", alignContent: "center", gap: 6 }}>
          {Array.from({ length: 100 }, (_, i) => (
            <div key={i} style={{ display: "flex", width: 36, height: 42, justifyContent: "center" }}>
              <Mark alive={living.has(i)} />
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size, fonts: fonts.length ? fonts : undefined },
  );
}
