import { ImageResponse } from "next/og";
import { int } from "@/lib/format";
import { loadWalletReceipt } from "@/lib/load";
import { isMint } from "@/lib/odds";

export const alt = "A Solana wallet's launchpad graveyard: how many of its launchpad tokens are dead, from CoinGecko data";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ owner: string }> }) {
  const { owner } = await params;
  const r = isMint(owner) ? await loadWalletReceipt(owner) : null;
  const s = r?.summary;
  const total = r?.launchpadTokens ?? 0;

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
          background: "radial-gradient(900px 500px at 10% -10%, rgba(226,77,77,0.20), transparent 60%), #0b0b0e",
          color: "#efefef",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 26, color: "#9c9c9c" }}>
          <div style={{ display: "flex", letterSpacing: 6 }}>MY LAUNCHPAD GRAVEYARD</div>
          <div style={{ display: "flex" }}>Data: CoinGecko</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 24 }}>
            <div style={{ display: "flex", fontSize: 170, fontWeight: 700, lineHeight: 1, letterSpacing: -6 }}>
              {s ? `${int(s.dead)}/${int(total)}` : "n/a"}
            </div>
          </div>
          <div style={{ display: "flex", fontSize: 44, marginTop: 16 }}>
            {s ? (total ? "launchpad tokens in this wallet are dead." : "No launchpad tokens in this wallet.") : "Couldn't read this wallet."}
          </div>
          {s && s.valueDeadUsd >= 1 && (
            <div style={{ display: "flex", fontSize: 36, marginTop: 14, color: "#cfcfcf" }}>
              {`$${int(Math.round(s.valueDeadUsd))} still sits in them.`}
            </div>
          )}
        </div>

        <div style={{ display: "flex", gap: 40, fontSize: 26, color: "#9c9c9c" }}>
          {(r?.dead ?? []).slice(0, 5).map((t) => (
            <div key={t.mint} style={{ display: "flex" }}>{`† ${t.label.slice(0, 12)}`}</div>
          ))}
        </div>
      </div>
    ),
    { ...size },
  );
}
