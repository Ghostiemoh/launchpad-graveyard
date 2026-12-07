import { ImageResponse } from "next/og";
import { buildBoard } from "@/lib/board";
import { pct } from "@/lib/format";
import { loadSiteData } from "@/lib/load";

export const alt = "Share of Solana launchpad tokens with no real market one day after launch, by launchpad";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Same series hues as the site (dark steps, validated on #141418).
const HUE: Record<string, string> = {
  "pump-fun": "#338ced",
  "meteora-dbc": "#e76624",
  "raydium-launchlab": "#00a888",
  "bags-fm": "#d28e05",
  "letsbonk-fun": "#e24d8b",
};

export default async function Image() {
  const { cohorts } = await loadSiteData();
  const board = buildBoard(cohorts);
  const h = board.headline;
  const day1 = board.rows
    .map((r) => ({ id: r.launchpad, name: r.name, rate: r.points.find((p) => p.ageDays === 1)?.rate }))
    .filter((r): r is { id: string; name: string; rate: number } => r.rate !== undefined);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 72px 60px",
          background: "radial-gradient(900px 500px at 10% -10%, rgba(51,140,237,0.22), transparent 60%), #0b0b0e",
          color: "#efefef",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 26, color: "#9c9c9c" }}>
          <div style={{ display: "flex", letterSpacing: 6 }}>LAUNCHPAD GRAVEYARD</div>
          <div style={{ display: "flex" }}>Data: CoinGecko</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 170, fontWeight: 700, lineHeight: 1, letterSpacing: -6 }}>
            {h ? pct(h.deadShare) : "n/a"}
          </div>
          <div style={{ display: "flex", fontSize: 40, marginTop: 16, maxWidth: 980 }}>
            {h ? `of ${h.name} launches have no real market one day after launch.` : "Solana launchpad survival, by day."}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", fontSize: 22, color: "#9c9c9c" }}>Alive one day after launch</div>
          <div style={{ display: "flex", gap: 56 }}>
            {day1.slice(0, 4).map((r) => (
              <div key={r.id} style={{ display: "flex", flexDirection: "column" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 22, color: "#9c9c9c" }}>
                  <div style={{ display: "flex", width: 14, height: 14, borderRadius: 7, background: HUE[r.id] ?? "#9c9c9c" }} />
                  {r.name}
                </div>
                <div style={{ display: "flex", fontSize: 44, fontWeight: 600, marginTop: 6 }}>{pct(r.rate)}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
