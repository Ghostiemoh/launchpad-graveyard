/**
 * Follow-ups: each run records which tokens of each saved cohort are alive at
 * that age. Comparing runs measures real transitions for the same tokens,
 * e.g. of tokens alive at day 2, the share alive at day 4. This replaces
 * odds built from a curve that mixes different launch days.
 */
import { isAlive, wilson, type AliveRule, type TokenSnapshot } from "./survival";

export interface FollowupLine {
  at: string;
  ageDays: number;
  total: number;
  alive: string[];
}

export function followupLine(tokens: TokenSnapshot[], rule: AliveRule, at: string, ageDays: number): FollowupLine {
  return { at, ageDays, total: tokens.length, alive: tokens.filter((t) => isAlive(t, rule)).map((t) => t.address) };
}

export function parseFollowups(text: string): FollowupLine[] {
  return text
    .split("\n")
    .filter((l) => l.trim())
    .map((l) => JSON.parse(l) as FollowupLine);
}

export interface Transition {
  launchpad: string;
  from: number;
  to: number;
  /** Tokens alive at `from`, summed over cohorts. */
  aliveAtFrom: number;
  /** Of those, alive again at `to`. */
  stillAlive: number;
  cohorts: number;
  rate: number;
  low: number;
  high: number;
}

/** Pools every cohort's (from, to) age pairs per launchpad. The latest record wins when an age was recorded twice. */
export function measureTransitions(cohorts: Array<{ launchpad: string; lines: FollowupLine[] }>): Transition[] {
  const acc = new Map<string, { launchpad: string; from: number; to: number; aliveAtFrom: number; stillAlive: number; cohorts: number }>();

  for (const { launchpad, lines } of cohorts) {
    const byAge = new Map<number, FollowupLine>();
    for (const l of [...lines].sort((a, b) => a.at.localeCompare(b.at))) byAge.set(l.ageDays, l);
    const ages = [...byAge.keys()].sort((a, b) => a - b);

    for (let i = 0; i < ages.length; i++) {
      for (let j = i + 1; j < ages.length; j++) {
        const fromSet = byAge.get(ages[i])!.alive;
        if (fromSet.length === 0) continue;
        const later = new Set(byAge.get(ages[j])!.alive);
        const key = `${launchpad}:${ages[i]}:${ages[j]}`;
        const cur = acc.get(key) ?? { launchpad, from: ages[i], to: ages[j], aliveAtFrom: 0, stillAlive: 0, cohorts: 0 };
        cur.aliveAtFrom += fromSet.length;
        cur.stillAlive += fromSet.filter((m) => later.has(m)).length;
        cur.cohorts += 1;
        acc.set(key, cur);
      }
    }
  }

  return [...acc.values()].map((t) => {
    const { low, high } = wilson(t.stillAlive, t.aliveAtFrom);
    return { ...t, rate: t.stillAlive / t.aliveAtFrom, low, high };
  });
}
