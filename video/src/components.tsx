import React from "react";
import { AbsoluteFill, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Video } from "@remotion/media";
import { C, MONO, SANS, easeOut, s } from "./theme";

/** Fades a scene in and out at its edges so overlapping scenes cross-dissolve. */
export const Fade: React.FC<{ children: React.ReactNode; inF?: number; outF?: number; lift?: number }> = ({
  children,
  inF = 12,
  outF = 12,
  lift = 0,
}) => {
  const f = useCurrentFrame();
  const { durationInFrames: d } = useVideoConfig();
  const a = Math.min(
    interpolate(f, [0, inF], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
    interpolate(f, [d - outF, d], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
  );
  const y = lift * (1 - easeOut(f / inF));
  return <AbsoluteFill style={{ opacity: a, transform: `translateY(${y}px)` }}>{children}</AbsoluteFill>;
};

/** Dark brand plane with a slow ambient glow, the same mood as the site. */
export const Backdrop: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / 30;
  const x1 = 12 + Math.sin(t / 7) * 6;
  const y1 = -8 + Math.cos(t / 9) * 5;
  const x2 = 88 + Math.cos(t / 8) * 5;
  const y2 = 104 + Math.sin(t / 10) * 5;
  return (
    <AbsoluteFill style={{ background: C.plane }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(1100px 700px at ${x1}% ${y1}%, rgba(99,239,179,0.13), transparent 62%), radial-gradient(900px 600px at ${x2}% ${y2}%, rgba(99,239,179,0.07), transparent 60%)`,
        }}
      />
      <AbsoluteFill
        style={{
          opacity: 0.06,
          backgroundImage:
            "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")",
        }}
      />
    </AbsoluteFill>
  );
};

/** Headstone mark from the logo. `draw` 0..1 animates the strokes on. */
export const LogoMark: React.FC<{ size: number; draw?: number }> = ({ size, draw = 1 }) => {
  const dash = (len: number, p: number) => ({ strokeDasharray: len, strokeDashoffset: len * (1 - p) });
  const p1 = Math.min(1, draw * 1.6);
  const p2 = Math.min(1, Math.max(0, draw * 2 - 0.3));
  const p3 = Math.min(1, Math.max(0, draw * 2 - 1));
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
      <path d="M7 28V13.5C7 8.25 11.03 4 16 4s9 4.25 9 9.5V28" stroke={C.ink1} strokeWidth="2.25" strokeLinecap="round" style={dash(62, p1)} />
      <path d="M4 28h24" stroke={C.ink1} strokeWidth="2.25" strokeLinecap="round" style={dash(24, p2)} />
      <path d="M10.25 21h2.75l2.25-8.75 2.5 8.75h4" stroke={C.accent} strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" style={dash(30, p3)} />
    </svg>
  );
};

export const Wordmark: React.FC<{ size: number }> = ({ size }) => (
  <span style={{ fontFamily: SANS, fontWeight: 700, fontSize: size, letterSpacing: "-0.03em", color: C.ink1 }}>
    Launchpad <span style={{ color: C.accent }}>Graveyard</span>
  </span>
);

export const Eyebrow: React.FC<{ children: React.ReactNode; color?: string; size?: number }> = ({ children, color = C.accent, size = 22 }) => (
  <div style={{ fontFamily: MONO, fontSize: size, letterSpacing: "0.18em", textTransform: "uppercase", color }}>{children}</div>
);

type Zoom = { from: number; to: number; ox: number; oy: number; panY?: number };

/**
 * The live-site footage inside a quiet browser window. The clip slowly pushes
 * in so a static page still feels alive.
 */
export const BrowserClip: React.FC<{
  src: string;
  url: string;
  trimBefore?: number;
  rate?: number;
  zoom?: Zoom;
  label?: string;
}> = ({ src, url, trimBefore = 0, rate = 1, zoom = { from: 1.02, to: 1.08, ox: 50, oy: 40 }, label }) => {
  const f = useCurrentFrame();
  const { durationInFrames: d } = useVideoConfig();
  const p = f / d;
  const sc = zoom.from + (zoom.to - zoom.from) * p;
  const enter = easeOut(f / 18);
  const W = 1600;
  const H = (W * 9) / 16;
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      {label && (
        <div style={{ position: "absolute", top: 34, left: 160, opacity: enter }}>
          <Eyebrow size={20}>{label}</Eyebrow>
        </div>
      )}
      <div
        style={{
          width: W,
          borderRadius: 22,
          overflow: "hidden",
          background: C.surface,
          border: `1px solid ${C.hairline}`,
          boxShadow: "0 40px 120px rgba(0,0,0,0.65), 0 0 0 1px rgba(99,239,179,0.06), 0 0 80px rgba(99,239,179,0.06)",
          transform: `translateY(${(1 - enter) * 30}px) scale(${0.97 + 0.03 * enter})`,
          marginTop: 24,
        }}
      >
        <div style={{ height: 44, display: "flex", alignItems: "center", gap: 9, padding: "0 18px", borderBottom: `1px solid ${C.hairline}`, background: "#0A100E" }}>
          {[0, 1, 2].map((i) => (
            <div key={i} style={{ width: 12, height: 12, borderRadius: 6, background: "rgba(241,246,244,0.14)" }} />
          ))}
          <div
            style={{
              marginLeft: 18,
              flex: 1,
              maxWidth: 620,
              height: 28,
              borderRadius: 14,
              background: "rgba(241,246,244,0.05)",
              display: "flex",
              alignItems: "center",
              padding: "0 14px",
              fontFamily: MONO,
              fontSize: 15,
              color: C.ink2,
              gap: 8,
            }}
          >
            <span style={{ color: C.accent }}>●</span>
            {url}
          </div>
        </div>
        <div style={{ width: W, height: H, overflow: "hidden", position: "relative" }}>
          <div style={{ width: W, height: H, transform: `scale(${sc})`, transformOrigin: `${zoom.ox}% ${zoom.oy}%` }}>
            <Video src={staticFile(src)} trimBefore={trimBefore} playbackRate={rate} muted style={{ width: W, height: H }} />
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** A stat card that slides in beside the footage. Times are in frames, relative to the parent sequence. */
export const Callout: React.FC<{
  at: number;
  until: number;
  label: string;
  value: string;
  sub: string;
  x?: number;
  y?: number;
}> = ({ at, until, label, value, sub, x = 1290, y = 640 }) => {
  const f = useCurrentFrame();
  if (f < at || f > until + 12) return null;
  const inP = easeOut((f - at) / 14);
  const outP = f > until ? 1 - (f - until) / 12 : 1;
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: 470,
        padding: "26px 30px 28px",
        borderRadius: 22,
        background: "rgba(10,16,14,0.88)",
        border: `1px solid rgba(99,239,179,0.35)`,
        boxShadow: "0 30px 80px rgba(0,0,0,0.6), 0 0 60px rgba(99,239,179,0.12)",
        backdropFilter: "blur(14px)",
        opacity: inP * outP,
        transform: `translateX(${(1 - inP) * 40}px)`,
      }}
    >
      <Eyebrow size={17}>{label}</Eyebrow>
      <div style={{ fontFamily: SANS, fontWeight: 700, fontSize: 96, lineHeight: 1, letterSpacing: "-0.04em", color: C.ink1, marginTop: 14 }}>{value}</div>
      <div style={{ fontFamily: SANS, fontSize: 26, lineHeight: 1.3, color: C.ink2, marginTop: 12 }}>{sub}</div>
    </div>
  );
};

export type Cap = [number, number, string];

/** Phrase captions, numbers picked out in the accent colour. `offset` is where the VO starts, in seconds, within the parent. */
export const Captions: React.FC<{ caps: Cap[]; offset: number }> = ({ caps, offset }) => {
  const f = useCurrentFrame();
  const t = f / 30 - offset;
  const cur = caps.find(([a, b]) => t >= a - 0.05 && t <= b + 0.25);
  if (!cur) return null;
  const [a, b] = cur;
  const k = Math.min(1, (t - a + 0.05) / 0.18) * Math.min(1, (b + 0.25 - t) / 0.18);
  const parts = cur[2].split(/(\$?[\d][\d,.]*[%×]?|\d+\s?in\s?\d+)/g);
  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 44 }}>
      <div
        style={{
          maxWidth: 1400,
          padding: "14px 28px",
          borderRadius: 16,
          background: "rgba(6,9,8,0.78)",
          border: `1px solid ${C.hairline}`,
          backdropFilter: "blur(10px)",
          fontFamily: SANS,
          fontSize: 38,
          lineHeight: 1.25,
          color: C.ink1,
          textAlign: "center",
          opacity: k,
          transform: `translateY(${(1 - k) * 8}px)`,
        }}
      >
        {parts.map((p, i) => (
          <span key={i} style={/\d/.test(p) ? { color: C.accent, fontWeight: 700 } : undefined}>
            {p}
          </span>
        ))}
      </div>
    </AbsoluteFill>
  );
};

/** Frames helper re-export for scenes. */
export { s };
