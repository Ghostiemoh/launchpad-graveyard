/**
 * How CoinGecko's onchain megafilter forgets dead pools, measured.
 *
 * For one launch hour per age, we count every pool megafilter still lists.
 * A launch hour has roughly the same number of pools at every age, so a
 * falling count means the index is dropping pools, not that fewer launched.
 * Then we score what is still listed, the way a naive study would, and set
 * it beside the survival of a fixed cohort.
 */
import { countWindow } from "./strata";
import { gatherMints, scoreTokens, type ApiClient } from "./collect";
import { survivalRate, type AliveRule } from "./survival";

export interface ListedPoint {
  ageDays: number;
  pools: number;
}

export interface NaiveRate {
  launchpad: string;
  ageDays: number;
  /** Tokens megafilter still lists for that launch day (or the sample of them). */
  listed: number;
  alive: number;
  rate: number | null;
  /** True when pages per hour were capped, so `listed` is a sample. */
  sampled: boolean;
}

export interface IndexBias {
  measuredAt: string;
  /** Hour of the launch day that was counted (UTC hour offset into the day). */
  hourOfDay: number;
  listed: Record<string, ListedPoint[]>;
  naive: NaiveRate[];
}

export const LISTED_AGES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 17, 21, 25, 30];

/** Pools listed at each age as a share of the typical count while young (days 1 to 6). */
export function listedShare(points: ListedPoint[]): Array<ListedPoint & { share: number }> {
  const young = points.filter((p) => p.ageDays <= 6).map((p) => p.pools);
  const base = young.length ? young.reduce((a, b) => a + b, 0) / young.length : 0;
  return points.map((p) => ({ ...p, share: base > 0 ? Math.min(1, p.pools / base) : 0 }));
}

/** First age at which fewer than half of a young hour's pools are still listed. */
export function cliffAge(points: ListedPoint[]): number | null {
  return listedShare(points).find((p) => p.share < 0.5)?.ageDays ?? null;
}

export interface MeasureOptions {
  client: ApiClient;
  launchpads: string[];
  hourOfDay?: number;
  ages?: number[];
  /** `sampled`: pages per hour are capped below what busy hours need, so `listed` is a sample. */
  naive: Array<{ launchpad: string; ageDays: number; pagesPerHour: number; sampled: boolean }>;
  rule: AliveRule;
  now?: Date;
}

export async function measureIndexBias({
  client,
  launchpads,
  hourOfDay = 12,
  ages = LISTED_AGES,
  naive,
  rule,
  now = new Date(),
}: MeasureOptions): Promise<IndexBias> {
  const listed: Record<string, ListedPoint[]> = {};
  for (const lp of launchpads) {
    listed[lp] = [];
    for (const ageDays of ages) {
      const h = ageDays * 24 + hourOfDay;
      listed[lp].push({ ageDays, pools: await countWindow(client, lp, { hourMin: h, hourMax: h + 1 }) });
    }
  }

  const rates: NaiveRate[] = [];
  for (const { launchpad, ageDays, pagesPerHour, sampled } of naive) {
    const windows = Array.from({ length: 24 }, (_, i) => ({ hourMin: ageDays * 24 + i, hourMax: ageDays * 24 + i + 1 }));
    const mints = await gatherMints({ client, launchpad, windows, pagesPerWindow: pagesPerHour });
    const s = survivalRate(await scoreTokens(client, mints), rule);
    rates.push({ launchpad, ageDays, listed: mints.length, alive: s.alive, rate: s.rate, sampled });
  }

  return { measuredAt: now.toISOString(), hourOfDay, listed, naive: rates };
}
