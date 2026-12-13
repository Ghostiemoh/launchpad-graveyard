"use client";

import { useState } from "react";
import { DrawPath, MOTION } from "@/components/motion";
import { int, pct } from "@/lib/format";
import type { ListedPoint } from "@/lib/indexBias";
import { seriesVar } from "@/lib/series";

export interface IndexLine {
  launchpad: string;
  name: string;
  points: Array<ListedPoint & { share: number }>;
}

const W = 760;
const H = 300;
const M = { top: 20, right: 24, bottom: 44, left: 52 };
const innerW = W - M.left - M.right;
const innerH = H - M.top - M.bottom;
const MAX_AGE = 30;
const r2 = (n: number) => Math.round(n * 100) / 100;
const x = (age: number) => r2(M.left + (age / MAX_AGE) * innerW);
const y = (share: number) => r2(M.top + (1 - share) * innerH);

interface Hover {
  line: IndexLine;
  p: IndexLine["points"][number];
}

/** Share of one launch hour's pools that megafilter still lists, by pool age. */
export function IndexChart({ lines, cliff }: { lines: IndexLine[]; cliff: number | null }) {
  const [hover, setHover] = useState<Hover | null>(null);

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
        aria-label="Share of a launch hour's pools still listed by CoinGecko megafilter, by days since launch. It falls from about 100% to under 15% at day 7."
        onMouseLeave={() => setHover(null)}
      >
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <g key={t}>
            <line x1={M.left} x2={M.left + innerW} y1={y(t)} y2={y(t)} stroke="var(--grid)" />
            <text x={M.left - 10} y={y(t)} dy="0.32em" textAnchor="end" className="fill-[var(--ink-2)] text-[12px] tabular-nums">
              {t * 100}%
            </text>
          </g>
        ))}
        {[1, 7, 14, 21, 30].map((t) => (
          <text key={t} x={x(t)} y={M.top + innerH + 20} textAnchor="middle" className="fill-[var(--ink-2)] text-[12px] tabular-nums">
            {t}
          </text>
        ))}
        <text x={M.left + innerW / 2} y={H - 4} textAnchor="middle" className="fill-[var(--ink-2)] text-[12px]">
          Days since launch
        </text>
        {cliff !== null && (
          <g>
            <line x1={x(cliff - 0.5)} x2={x(cliff - 0.5)} y1={M.top} y2={M.top + innerH} stroke="var(--critical)" strokeDasharray="4 4" />
            <text x={x(cliff - 0.5) + 8} y={M.top + 14} className="fill-[var(--ink-1)] text-[13px]">
              Dead pools drop out here
            </text>
          </g>
        )}
        {lines.map((l, li) => (
          <g key={l.launchpad}>
            <DrawPath
              d={l.points.map((p, i) => `${i === 0 ? "M" : "L"}${x(p.ageDays)},${y(p.share)}`).join(" ")}
              stroke={seriesVar(l.launchpad)}
              delay={li * MOTION.stagger * 2}
            />
            {l.points.map((p) => (
              <circle
                key={p.ageDays}
                cx={x(p.ageDays)}
                cy={y(p.share)}
                r={hover?.line.launchpad === l.launchpad && hover.p.ageDays === p.ageDays ? 5.5 : 3.5}
                fill={seriesVar(l.launchpad)}
                className="cursor-pointer outline-none"
                tabIndex={0}
                aria-label={`${l.name}, day ${p.ageDays}: ${int(p.pools)} pools listed`}
                onMouseEnter={() => setHover({ line: l, p })}
                onFocus={() => setHover({ line: l, p })}
                onBlur={() => setHover(null)}
              />
            ))}
          </g>
        ))}
      </svg>
      {hover && (
        <div
          role="status"
          className="pointer-events-none absolute z-10 w-56 -translate-x-1/2 rounded-xl border border-[var(--hairline)] bg-[var(--tooltip)] p-3 text-sm shadow-2xl backdrop-blur-md"
          style={{
            left: `${Math.min(80, Math.max(20, (x(hover.p.ageDays) / W) * 100))}%`,
            top: `calc(${(y(hover.p.share) / H) * 100}% + 3rem)`,
          }}
        >
          <div className="font-medium text-[var(--ink-1)]">
            {hover.line.name}, day {hover.p.ageDays}
          </div>
          <div className="mt-1 text-xl font-semibold tabular-nums text-[var(--ink-1)]">{int(hover.p.pools)} pools listed</div>
          <div className="text-[var(--ink-2)]">{pct(hover.p.share)} of a young launch hour</div>
        </div>
      )}
    </figure>
  );
}
