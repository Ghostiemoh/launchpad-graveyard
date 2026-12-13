"use client";

import { useState } from "react";
import { DrawPath, MOTION } from "@/components/motion";
import { int, pct } from "@/lib/format";
import type { KmPoint } from "@/lib/lifespan";
import { seriesVar } from "@/lib/series";

export interface LifespanLine {
  launchpad: string;
  name: string;
  sampled: number;
  curve: KmPoint[];
}

const W = 760;
const H = 340;
const M = { top: 20, right: 24, bottom: 44, left: 56 };
const innerW = W - M.left - M.right;
const innerH = H - M.top - M.bottom;
const X_MIN = 0.5;
const X_MAX = 168;
const FLOOR = 0.001;
const X_TICKS = [1, 3, 6, 12, 24, 48, 72, 168];
const Y_TICKS = [0.001, 0.01, 0.1, 1];
const r2 = (n: number) => Math.round(n * 100) / 100;
const x = (h: number) => r2(M.left + (Math.log(Math.max(h, X_MIN) / X_MIN) / Math.log(X_MAX / X_MIN)) * innerW);
const y = (s: number) => {
  const lo = Math.log10(FLOOR);
  return r2(M.top + (1 - (Math.log10(Math.max(s, FLOOR)) - lo) / -lo) * innerH);
};
const hourLabel = (h: number) => (h < 24 ? `${h}h` : `${h / 24}d`);

/** Step path of a Kaplan-Meier curve, cut at X_MAX. */
function stepPath(curve: KmPoint[]): string {
  const pts = curve.filter((p) => p.hours <= X_MAX);
  let d = `M${x(X_MIN)},${y(1)}`;
  let prev = 1;
  for (const p of pts) {
    if (p.hours <= 0) {
      prev = p.survival;
      d = `M${x(X_MIN)},${y(prev)}`;
      continue;
    }
    d += ` L${x(p.hours)},${y(prev)} L${x(p.hours)},${y(p.survival)}`;
    prev = p.survival;
  }
  return `${d} L${x(X_MAX)},${y(prev)}`;
}

const at = (curve: KmPoint[], h: number) => {
  let s = 1;
  for (const p of curve) {
    if (p.hours <= h) s = p.survival;
    else break;
  }
  return s;
};

/** Share of launches still trading, by hours since launch, one line per launchpad. */
export function LifespanChart({ lines }: { lines: LifespanLine[] }) {
  const [hourHover, setHourHover] = useState<number | null>(null);

  return (
    <figure className="relative m-0">
      <ul className="mb-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-[var(--ink-2)]" aria-label="Legend">
        {lines.map((l) => (
          <li key={l.launchpad} className="flex items-center gap-2">
            <span className="inline-block h-[3px] w-4 rounded-full" style={{ background: seriesVar(l.launchpad) }} />
            {l.name}
          </li>
        ))}
      </ul>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full overflow-visible"
        role="img"
        aria-label="Share of launched tokens still trading by hours since launch, log scales, one line per launchpad"
        onMouseLeave={() => setHourHover(null)}
      >
        {Y_TICKS.map((t) => (
          <g key={t}>
            <line x1={M.left} x2={M.left + innerW} y1={y(t)} y2={y(t)} stroke="var(--grid)" />
            <text x={M.left - 10} y={y(t)} dy="0.32em" textAnchor="end" className="fill-[var(--ink-2)] text-[12px] tabular-nums">
              {t * 100}%
            </text>
          </g>
        ))}
        {X_TICKS.map((t) => (
          <g key={t}>
            <text x={x(t)} y={M.top + innerH + 20} textAnchor="middle" className="fill-[var(--ink-2)] text-[12px] tabular-nums">
              {hourLabel(t)}
            </text>
            {/* Column hit target per tick, for the readout */}
            <rect
              x={x(t) - 18}
              y={M.top}
              width={36}
              height={innerH}
              fill="transparent"
              className="cursor-pointer outline-none"
              tabIndex={0}
              aria-label={`${hourLabel(t)} after launch: ${lines.map((l) => `${l.name} ${pct(at(l.curve, t))}`).join(", ")}`}
              onMouseEnter={() => setHourHover(t)}
              onFocus={() => setHourHover(t)}
              onBlur={() => setHourHover(null)}
            />
          </g>
        ))}
        <text x={M.left + innerW / 2} y={H - 4} textAnchor="middle" className="fill-[var(--ink-2)] text-[12px]">
          Time since launch (log scale)
        </text>
        {hourHover !== null && (
          <line x1={x(hourHover)} x2={x(hourHover)} y1={M.top} y2={M.top + innerH} stroke="var(--axis)" strokeDasharray="3 3" />
        )}
        {lines.map((l, i) => (
          <g key={l.launchpad} className="pointer-events-none">
            <DrawPath d={stepPath(l.curve)} stroke={seriesVar(l.launchpad)} delay={i * MOTION.stagger * 2} />
          </g>
        ))}
      </svg>
      {hourHover !== null && (
        <div
          role="status"
          className="pointer-events-none absolute top-14 z-10 w-60 -translate-x-1/2 rounded-xl border border-[var(--hairline)] bg-[var(--tooltip)] p-3 text-sm shadow-2xl backdrop-blur-md"
          style={{ left: `${Math.min(78, Math.max(22, (x(hourHover) / W) * 100))}%` }}
        >
          <div className="mb-1 font-medium text-[var(--ink-1)]">Still trading {hourLabel(hourHover)} after launch</div>
          {lines.map((l) => (
            <div key={l.launchpad} className="flex items-center justify-between gap-3 text-[var(--ink-2)]">
              <span className="flex items-center gap-2">
                <span className="inline-block h-2 w-2 rounded-full" style={{ background: seriesVar(l.launchpad) }} />
                {l.name}
              </span>
              <span className="tabular-nums text-[var(--ink-1)]">{pct(at(l.curve, hourHover))}</span>
            </div>
          ))}
          <div className="mt-1 text-[var(--ink-3)]">{int(lines.reduce((s, l) => s + l.sampled, 0))} tokens sampled</div>
        </div>
      )}
    </figure>
  );
}
