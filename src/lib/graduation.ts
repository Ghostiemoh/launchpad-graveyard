/**
 * Does graduating help? Pools registry cohorts old enough for the launch
 * buzz to be over and compares graduates with everyone else. Thresholds
 * differ by launchpad: on Meteora DBC (and Bags.fm, built on it) the creator
 * picks the bar, so many "graduates" migrate into pools holding a few dollars.
 */
import { isAlive, type AliveRule, type TokenSnapshot } from "./survival";

/** Graduates with less than this much liquidity count as token graduations. */
export const HOLLOW_USD = 100;
export const MIN_AGE_DAYS = 3;

export interface GraduationStat {
  launchpad: string;
  ages: number[];
  total: number;
  graduated: number;
  /** Graduates holding under HOLLOW_USD of liquidity. */
  hollow: number;
  graduatesAlive: number;
  othersAlive: number;
}

export function graduationStats(
  cohorts: Array<{ launchpad: string; ageDays: number; source: string; tokens?: TokenSnapshot[] }>,
  rule: AliveRule,
  minAge = MIN_AGE_DAYS,
): GraduationStat[] {
  const by = new Map<string, GraduationStat>();
  for (const c of cohorts) {
    if (c.source !== "registry" || c.ageDays < minAge || !c.tokens?.length) continue;
    const s =
      by.get(c.launchpad) ??
      ({ launchpad: c.launchpad, ages: [], total: 0, graduated: 0, hollow: 0, graduatesAlive: 0, othersAlive: 0 } as GraduationStat);
    s.ages.push(c.ageDays);
    for (const t of c.tokens) {
      s.total++;
      const alive = isAlive(t, rule);
      if (t.graduated) {
        s.graduated++;
        if (t.totalReserveUsd < HOLLOW_USD) s.hollow++;
        if (alive) s.graduatesAlive++;
      } else if (alive) s.othersAlive++;
    }
    by.set(c.launchpad, s);
  }
  return [...by.values()].map((s) => ({ ...s, ages: [...new Set(s.ages)].sort((a, b) => a - b) }));
}
