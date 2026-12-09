/**
 * Stratified sampling by launch hour. Megafilter sampling takes at most a
 * few pages per hour, so a 300-launch burst hour and a 5-launch quiet hour
 * would otherwise count equally. Each hour records its true launch count,
 * and survival is the hour-weighted average of per-hour rates.
 */
import { megafilterParams } from "./client";
import type { AgeWindow } from "./cohort";
import type { ApiClient } from "./collect";
import { isAlive, type AliveRule, type TokenSnapshot } from "./survival";

const PAGE = 20;
const MAX_PAGE = 2_048;
const Z_95 = 1.959964;

type Page = { data: Array<{ relationships?: { base_token?: { data?: { id?: string } } } }> };

const mintOf = (p: Page["data"][number]) => p.relationships?.base_token?.data?.id?.replace(/^solana_/, "");

function pager(client: ApiClient, launchpad: string, w: AgeWindow) {
  const cache = new Map<number, Page>();
  return async (page: number): Promise<Page> => {
    if (!cache.has(page)) {
      cache.set(page, (await client.get("/onchain/pools/megafilter", megafilterParams(launchpad, w, page))) as Page);
    }
    return cache.get(page)!;
  };
}

/** Exact number of pools in one age window, by binary search on the last full page. */
export async function countWindow(client: ApiClient, launchpad: string, w: AgeWindow): Promise<number> {
  const get = pager(client, launchpad, w);
  const size = async (p: number) => (await get(p)).data.length;

  if ((await size(1)) < PAGE) return size(1);
  let lo = 1; // known full
  let hi = 2;
  while ((await size(hi)) === PAGE) {
    lo = hi;
    hi *= 2;
    if (hi > MAX_PAGE) throw new Error(`More than ${MAX_PAGE * PAGE} pools in one hour for ${launchpad}`);
  }
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if ((await size(mid)) === PAGE) lo = mid;
    else hi = mid;
  }
  return lo * PAGE + (await size(hi));
}

export interface HourStratum {
  /** Hour of the launch day, 0-23 (UTC when windows come from utcDayWindows). */
  hour: number;
  /** True number of launches in that hour. */
  total: number;
  /** Sampled launch mints from that hour. */
  mints: string[];
}

export interface GatherHoursOptions {
  client: ApiClient;
  launchpad: string;
  /**
   * The 24 hour windows, or a function giving hour i's window. Megafilter
   * measures pool age from the moment each request arrives, so on a long run
   * windows computed once at the start drift; a function is called just
   * before its hour is queried.
   */
  windows: AgeWindow[] | ((hour: number) => AgeWindow);
  hours?: number;
  pagesPerWindow: number;
}

export async function gatherHours({ client, launchpad, windows, hours = 24, pagesPerWindow }: GatherHoursOptions): Promise<HourStratum[]> {
  const out: HourStratum[] = [];
  const n = Array.isArray(windows) ? windows.length : hours;
  for (let hour = 0; hour < n; hour++) {
    const w = Array.isArray(windows) ? windows[hour] : windows(hour);
    const get = pager(client, launchpad, w);
    const mints = new Set<string>();
    let short = false;
    for (let page = 1; page <= pagesPerWindow; page++) {
      const res = await get(page);
      for (const p of res.data) {
        const m = mintOf(p);
        if (m) mints.add(m);
      }
      if (res.data.length < PAGE) {
        short = true;
        break;
      }
    }
    // A short page means we saw the whole hour; otherwise count it.
    const total = short ? mints.size : await countWindow(client, launchpad, w);
    out.push({ hour, total, mints: [...mints] });
  }
  return out;
}

export interface WeightedSurvival {
  alive: number;
  /** Tokens sampled and scored. */
  total: number;
  /** Launches the sample stands for (sum of hour totals). */
  population: number;
  rate: number | null;
  low: number | null;
  high: number | null;
}

/** Hour-weighted survival with a 95% interval (Agresti-adjusted per-hour variance, finite-population corrected). */
export function weightedSurvival(hours: HourStratum[], tokens: TokenSnapshot[], rule: AliveRule): WeightedSurvival {
  const byMint = new Map(tokens.map((t) => [t.address, t]));
  let alive = 0;
  let total = 0;
  let weight = 0;
  let weightedSum = 0;
  const strata: Array<{ N: number; n: number; a: number }> = [];

  for (const h of hours) {
    const scored = h.mints.map((m) => byMint.get(m)).filter((t): t is TokenSnapshot => t !== undefined);
    const n = scored.length;
    if (n === 0 || h.total === 0) continue;
    const a = scored.filter((t) => isAlive(t, rule)).length;
    alive += a;
    total += n;
    weight += h.total;
    weightedSum += h.total * (a / n);
    strata.push({ N: Math.max(h.total, n), n, a });
  }

  const population = hours.reduce((s, h) => s + h.total, 0);
  if (weight === 0) return { alive, total, population, rate: null, low: null, high: null };

  const rate = weightedSum / weight;
  let variance = 0;
  for (const { N, n, a } of strata) {
    const p = (a + 1) / (n + 2);
    const fpc = N > 1 ? (N - n) / (N - 1) : 0;
    variance += (N / weight) ** 2 * ((p * (1 - p)) / n) * fpc;
  }
  const half = Z_95 * Math.sqrt(variance);
  return { alive, total, population, rate, low: Math.max(0, rate - half), high: Math.min(1, rate + half) };
}
