/**
 * Turns scored cohorts (registry + chain) into what the site shows:
 * one survival curve per launchpad, a small-sample list and a headline.
 * Pure: the page loads the JSON and passes it in.
 */
import { LAUNCHPADS } from "./launchpads";
import type { SurvivalResult } from "./survival";
import type { WeightedSurvival } from "./strata";

/** Launches a launchpad needs on a typical (median) launch day to get a curve. */
export const MIN_POPULATION = 100;

export interface BoardCohort {
  launchpad: string;
  launchDate: string;
  ageDays: number;
  source: "registry" | "chain";
  collectedAt: string;
  survival: SurvivalResult;
  weighted?: WeightedSurvival;
}

export interface CurvePoint {
  ageDays: number;
  launchDate: string;
  source: "registry" | "chain";
  rate: number;
  low: number;
  high: number;
  sampled: number;
  /** Launches the point stands for (hour-weighted population, else the sample). */
  population: number;
  weighted: boolean;
}

export interface BoardRow {
  launchpad: string;
  name: string;
  points: CurvePoint[];
}

export interface Board {
  rows: BoardRow[];
  smallSample: Array<{ launchpad: string; name: string; population: number }>;
  noLaunches: Array<{ launchpad: string; name: string }>;
  headline: {
    launchpad: string;
    name: string;
    ageDays: number;
    deadShare: number;
    population: number;
    weighted: boolean;
  } | null;
  updatedAt: string | null;
}

const nameOf = (id: string) => LAUNCHPADS.find((l) => l.id === id)?.name ?? id;

function toPoint(c: BoardCohort): CurvePoint | null {
  const s = c.weighted ?? c.survival;
  if (s.rate === null || s.low === null || s.high === null) return null;
  return {
    ageDays: c.ageDays,
    launchDate: c.launchDate,
    source: c.source,
    rate: s.rate,
    low: s.low,
    high: s.high,
    sampled: s.total,
    population: c.weighted?.population ?? c.survival.total,
    weighted: c.weighted !== undefined,
  };
}

function median(xs: number[]): number {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export function buildBoard(cohorts: BoardCohort[]): Board {
  const byPad = new Map<string, Map<number, BoardCohort>>();
  for (const c of cohorts) {
    const ages = byPad.get(c.launchpad) ?? new Map<number, BoardCohort>();
    const prev = ages.get(c.ageDays);
    if (!prev || c.collectedAt > prev.collectedAt) ages.set(c.ageDays, c);
    byPad.set(c.launchpad, ages);
  }

  const rows: BoardRow[] = [];
  const smallSample: Board["smallSample"] = [];
  const noLaunches: Board["noLaunches"] = [];

  for (const [launchpad, ages] of byPad) {
    const points = [...ages.values()]
      .map(toPoint)
      .filter((p): p is CurvePoint => p !== null)
      .sort((a, b) => a.ageDays - b.ageDays);
    // Typical launch day, so a single burst day can't qualify a small launchpad.
    const registry = points.filter((p) => p.source === "registry");
    const population = median((registry.length ? registry : points).map((p) => p.population));
    const name = nameOf(launchpad);
    if (points.length === 0) noLaunches.push({ launchpad, name });
    else if (population < MIN_POPULATION) smallSample.push({ launchpad, name, population });
    else rows.push({ launchpad, name, points });
  }

  const day1 = (r: BoardRow) => r.points.find((p) => p.ageDays === 1)?.rate ?? -1;
  rows.sort((a, b) => day1(b) - day1(a));

  const largest = [...rows]
    .map((r) => ({ r, p: r.points.find((p) => p.ageDays === 1) }))
    .filter((x): x is { r: BoardRow; p: CurvePoint } => x.p !== undefined)
    .sort((a, b) => b.p.population - a.p.population)[0];

  const updatedAt = cohorts.reduce<string | null>((m, c) => (m === null || c.collectedAt > m ? c.collectedAt : m), null);

  return {
    rows,
    smallSample,
    noLaunches,
    headline: largest
      ? {
          launchpad: largest.r.launchpad,
          name: largest.r.name,
          ageDays: 1,
          deadShare: 1 - largest.p.rate,
          population: largest.p.population,
          weighted: largest.p.weighted,
        }
      : null,
    updatedAt,
  };
}
