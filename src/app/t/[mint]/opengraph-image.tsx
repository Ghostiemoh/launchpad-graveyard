import { ImageResponse } from "next/og";
import { brandFonts, OG } from "@/lib/ogFont";
import { lifespanText, outlivedText } from "@/lib/certificate";
import { int } from "@/lib/format";
import { loadCertificate } from "@/lib/load";
import { isMint } from "@/lib/odds";

export const alt = "A Solana launch's death certificate: how long it kept trading, from CoinGecko data";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const day = (sec: number) =>
  new Date(sec * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export default async function Image({ params }: { params: Promise<{ mint: string }> }) {
  const { mint } = await params;
  const fonts = await brandFonts();
  const c = isMint(mint) ? await loadCertificate(mint) : null;
  const life = c?.life ?? null;
  const name = c ? (c.symbol ? `$${c.symbol}` : (c.name ?? "Unknown token")) : "Unknown token";
  const alive = life !== null && !life.dead;
  const big = !life ? "n/a" : life.lifespanHours === 0 && life.dead ? "0 hours" : lifespanText(life.lifespanHours);
  const caption = !life ? "No trading found." : alive ? "and still trading." : life.lifespanHours === 0 ? "of real trading." : "of real trading, then nothing.";
  const born = c?.launchedAt ? day(Date.parse(c.launchedAt) / 1000) : null;
  const died = c?.lastActiveAt ? day(c.lastActiveAt) : null;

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
          background: OG.glow,
          color: OG.ink1,
          fontFamily: "Space Grotesk",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 26, color: OG.ink2 }}>
          <div style={{ display: "flex", letterSpacing: 6 }}>{alive ? "LIFE SO FAR" : "DEATH CERTIFICATE"}</div>
          <div style={{ display: "flex" }}>Data: CoinGecko</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 64, fontWeight: 700, maxWidth: 1050 }}>{name.slice(0, 28)}</div>
          {/* The lifespan gets its own line and the caption sits under it, so a long
              phrase like "under an hour" can't wrap and push the caption sideways. */}
          <div style={{ display: "flex", flexDirection: "column", marginTop: 14 }}>
            <div
              style={{
                display: "flex",
                fontSize: big.length > 9 ? 104 : 120,
                fontWeight: 700,
                lineHeight: 1.05,
                letterSpacing: -4,
                color: OG.accent,
                whiteSpace: "nowrap",
              }}
            >
              {big}
            </div>
            <div style={{ display: "flex", fontSize: 38, color: OG.ink1, marginTop: 10 }}>{caption}</div>
          </div>
          {life && c?.outlived !== null && c?.outlived !== undefined && c.launchpadName && (
            <div style={{ display: "flex", fontSize: 32, marginTop: 18, color: OG.ink2 }}>
              {`${alive ? "Already outlived" : "Outlived"} ${outlivedText(c.outlived)} of ${c.launchpadName} launches.`}
            </div>
          )}
        </div>

        <div style={{ display: "flex", gap: 40, fontSize: 25, color: OG.ink2 }}>
          {c?.launchpadName && <div style={{ display: "flex" }}>{c.launchpadName}</div>}
          {born && <div style={{ display: "flex" }}>{`Born ${born}`}</div>}
          {died && <div style={{ display: "flex" }}>{`Last traded ${died}`}</div>}
          {life && life.peakHourUsd > 0 && <div style={{ display: "flex" }}>{`Best hour $${int(Math.round(life.peakHourUsd))}`}</div>}
        </div>
      </div>
    ),
    { ...size, fonts: fonts.length ? fonts : undefined },
  );
}
