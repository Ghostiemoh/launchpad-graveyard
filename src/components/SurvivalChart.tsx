"use client";

import { useMemo, useState } from "react";
import type { BoardRow, CurvePoint } from "@/lib/board";
import { int, pct, shortDate } from "@/lib/format";
import { seriesVar } from "@/lib/series";

const W = 760;
const H = 380;
const M = { top: 24, right: 150, bottom: 44, left: 56 };
const FLOOR = 0.0005; // 0.05%: zero rates sit on the floor, drawn hollow
const Y_TICKS = [0.001, 0.01, 0.1, 1];
const X_TICKS = [1, 2, 3, 5, 7, 14, 30];

interface Hover {
  row: BoardRow;
  p: CurvePoint;
  x: number;
  y: number;
}

export function SurvivalChart({ rows }: { rows: BoardRow[] }) {
  const [hover, setHover] = useState<Hover | null>(null);

  const maxAge = Math.max(7, ...rows.flatMap((r) => r.points.map((p) => p.ageDays)));
  const innerW = W - M.left - M.right;
  const innerH = H - M.top - M.bottom;
  // Rounded so server and browser Math.log agree (avoids hydration mismatches).
  const r2 = (n: number) => Math.round(n * 100) / 100;
  const x = (age: number) => r2(M.left + (Math.log(age) / Math.log(maxAge)) * innerW);
  const y = (rate: number) => {
    const v = Math.log10(Math.max(rate, FLOOR));
    const lo = Math.log10(FLOOR);
    return r2(M.top + (1 - (v - lo) / (0 - lo)) * innerH);
  };

  // Direct labels at each line's last point, nudged apart to avoid collisions.
  const labels = useMemo(() => {
    const raw = rows.map((r) => {
      const last = r.points[r.points.length - 1];
      return { row: r, y: y(last.rate) };
    });
    raw.sort((a, b) => a.y - b.y);
    for (let i = 1; i < raw.length; i++) raw[i].y = Math.max(raw[i].y, raw[i - 1].y + 16);
    return raw;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, maxAge]);

  const show = (row: BoardRow, p: CurvePoint) => setHover({ row, p, x: x(p.ageDays), y: y(p.rate) });

  return (
    <figure className="relative m-0">
      <ul className="mb-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-[var(--ink-2)]" aria-label="Legend">
        {rows.map((r) => (
          <li key={r.launchpad} className="flex items-center gap-2">
            <span className="inline-block h-[3px] w-4 rounded-full" style={{ background: seriesVar(r.launchpad) }} />
            {r.name}
          </li>
        ))}
        <li className="flex items-center gap-2">
          <span className="inline-block h-2.5 w-2.5 rounded-full border-2 border-[var(--ink-2)]" />
          hollow = 0% (drawn at 0.05%)
        </li>
      </ul>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full overflow-visible"
        role="img"
        aria-label="Share of launched tokens still alive by days since launch, log scale, one line per launchpad"
        onMouseLeave={() => setHover(null)}
      >
        {Y_TICKS.map((t) => (
          <g key={t}>
            <line x1={M.left} x2={M.left + innerW} y1={y(t)} y2={y(t)} stroke="var(--grid)" strokeWidth={1} />
            <text x={M.left - 10} y={y(t)} dy="0.32em" textAnchor="end" className="fill-[var(--ink-2)] text-[12px] tabular-nums">
              {`${t * 100}%`}
            </text>
          </g>
        ))}
        <line x1={M.left} x2={M.left + innerW} y1={M.top + innerH} y2={M.top + innerH} stroke="var(--axis)" />
        {X_TICKS.filter((t) => t <= maxAge).map((t) => (
          <text key={t} x={x(t)} y={M.top + innerH + 20} textAnchor="middle" className="fill-[var(--ink-2)] text-[12px] tabular-nums">
            {t}
          </text>
        ))}
        <text x={M.left + innerW / 2} y={H - 4} textAnchor="middle" className="fill-[var(--ink-2)] text-[12px]">
          Days since launch (log scale)
        </text>

        {hover && (
          <line x1={hover.x} x2={hover.x} y1={M.top} y2={M.top + innerH} stroke="var(--axis)" strokeDasharray="3 3" />
        )}

        {rows.map((r) => (
          <g key={r.launchpad}>
            <polyline
              fill="none"
              stroke={seriesVar(r.launchpad)}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              points={r.points.map((p) => `${x(p.ageDays)},${y(p.rate)}`).join(" ")}
            />
            {r.points.map((p) => {
              const zero = p.rate === 0;
              const active = hover?.row.launchpad === r.launchpad && hover.p.ageDays === p.ageDays;
              return (
                <g key={p.ageDays}>
                  <circle
                    cx={x(p.ageDays)}
                    cy={y(p.rate)}
                    r={active ? 6 : 4.5}
                    fill={zero ? "var(--surface)" : seriesVar(r.launchpad)}
                    stroke={zero ? seriesVar(r.launchpad) : "var(--surface)"}
                    strokeWidth={2}
                  />
                  {/* Hit target larger than the mark */}
                  <circle
                    cx={x(p.ageDays)}
                    cy={y(p.rate)}
                    r={14}
                    fill="transparent"
                    className="cursor-pointer outline-none"
                    tabIndex={0}
                    aria-label={`${r.name}, day ${p.ageDays}: ${pct(p.rate)} alive`}
                    onMouseEnter={() => show(r, p)}
                    onFocus={() => show(r, p)}
                    onBlur={() => setHover(null)}
                  />
                </g>
              );
            })}
          </g>
        ))}

        {labels.map(({ row, y: ly }) => {
          const last = row.points[row.points.length - 1];
          return (
            <text key={row.launchpad} x={x(last.ageDays) + 12} y={ly} dy="0.32em" className="fill-[var(--ink-1)] text-[13px]">
              {row.name} · {pct(last.rate)}
            </text>
          );
        })}
      </svg>

      {hover && (
        <div
          role="status"
          className={`pointer-events-none absolute z-10 w-60 rounded-xl ${
            hover.x < W * 0.3 ? "translate-x-3" : hover.x > W * 0.7 ? "-translate-x-[calc(100%+0.75rem)]" : "-translate-x-1/2"
          } border border-[var(--hairline)] bg-[var(--tooltip)] p-3 text-sm shadow-2xl backdrop-blur-md`}
          style={{ left: `${(hover.x / W) * 100}%`, top: `calc(${(hover.y / H) * 100}% + 3.5rem)` }}
        >
          <div className="flex items-center gap-2 font-medium text-[var(--ink-1)]">
            <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: seriesVar(hover.row.launchpad) }} />
            {hover.row.name}, day {hover.p.ageDays}
          </div>
          <div className="mt-1 text-2xl font-semibold tabular-nums text-[var(--ink-1)]">{pct(hover.p.rate)} alive</div>
          <div className="mt-1 text-[var(--ink-2)]">
            95% interval {pct(hover.p.low)} to {pct(hover.p.high)}
          </div>
          <div className="text-[var(--ink-2)]">
            Launched {shortDate(hover.p.launchDate)} · {int(hover.p.sampled)} sampled
            {hover.p.population > hover.p.sampled ? ` of ${int(hover.p.population)}` : ""}
          </div>
          <div className="text-[var(--ink-2)]">{hover.p.source === "chain" ? "Sampled from Solana blocks" : "Registry cohort"}</div>
        </div>
      )}
    </figure>
  );
}
