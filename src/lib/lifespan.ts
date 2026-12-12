/**
 * Lifespans: how many hours a launch kept trading, from hourly pool OHLCV.
 *
 * A token is "active" in an hour with at least MIN_HOUR_USD of volume across
 * its pools. Its lifespan runs from launch to the end of its last active
 * hour. It counts as dead once a full day passes with no active hour; a
 * token not yet dead is censored at the end of its last active hour. Survival by hour is a
 * Kaplan-Meier estimate, weighted by each launch hour's true launch count so
 * a sample of 8 tokens from a 2,000-launch hour stands for 2,000.
 */
import { chunk, type ApiClient } from "./collect";
import { LAUNCHPADS } from "./launchpads";
import type { HourStratum } from "./strata";

export const MIN_HOUR_USD = 100;
export const DEAD_AFTER_HOURS = 24;
export const PER_HOUR = 8;
/** Bumped when a change makes saved lifespans wrong; older files are measured again. */
export const LIFESPAN_METHOD = 3;
/** Oldest method whose dead tokens are still right; files older than this are measured again from scratch. */
export const KEEP_DEAD_FROM_METHOD = 2;
const LAUNCHPAD_IDS = new Set<string>(LAUNCHPADS.map((l) => l.id));
const HOUR = 3_600;

export interface Candle {
  /** Hour start, unix seconds. */
  t: number;
  volumeUsd: number;
}

export interface TokenLife {
  mint: string;
  /** UTC launch hour 0-23, the stratum the token was sampled from. */
  hour: number;
  /** Launch time, unix seconds. */
  launchAt: number;
  /** Hours from launch to the end of the last active hour (0 if never active). */
  lifespanHours: number;
  /** True once a full day has passed with no active hour. */
  dead: boolean;
  peakHourUsd: number;
  peakAt: number | null;
  totalVolumeUsd: number;
  pools: number;
  checkedAt: number;
}

export interface LifespanCohort {
  launchpad: string;
  launchDate: string;
  /** Weight per launch hour: true launches in the hour / sampled in the hour. */
  hours: Array<{ hour: number; total: number; sampled: number }>;
  tokens: TokenLife[];
  measuredAt: string;
  /** LIFESPAN_METHOD the file was measured with (absent means 1). */
  method?: number;
}

/** Up to `perHour` mints from each hour, spread evenly through the hour's sample. */
export function sampleHours(hours: HourStratum[], perHour = PER_HOUR): Array<{ hour: number; total: number; mints: string[] }> {
  return hours.map((h) => {
    const n = h.mints.length;
    const k = Math.min(perHour, n);
    const picks = Array.from({ length: k }, (_, i) => h.mints[Math.floor((i * n) / k)]);
    return { hour: h.hour, total: h.total, mints: picks };
  });
}

/** Sums volume per hour across a token's pools. */
export function mergeCandles(lists: Candle[][]): Candle[] {
  const by = new Map<number, number>();
  for (const list of lists) for (const c of list) by.set(c.t, (by.get(c.t) ?? 0) + c.volumeUsd);
  return [...by.entries()].map(([t, volumeUsd]) => ({ t, volumeUsd })).sort((a, b) => a.t - b.t);
}

/** CoinGecko ohlcv_list rows are [time, open, high, low, close, volume]. */
export function parseOhlcv(list: number[][] | undefined | null): Candle[] {
  return (list ?? []).map((r) => ({ t: Number(r[0]), volumeUsd: Number(r[5]) || 0 }));
}

/** End of the last hour with MIN_HOUR_USD of volume after launch, unix seconds; null if there was none. */
export function lastActiveEnd(candles: Candle[], launchAt: number): number | null {
  let last: number | null = null;
  for (const c of candles) if (c.volumeUsd >= MIN_HOUR_USD && c.t + HOUR > launchAt && (last === null || c.t > last)) last = c.t;
  return last === null ? null : last + HOUR;
}

export function lifeFromCandles(
  mint: string,
  hour: number,
  launchAt: number,
  candles: Candle[],
  now: number,
  pools: number,
): TokenLife {
  const lastEnd = lastActiveEnd(candles, launchAt) ?? launchAt;
  const peak = candles.reduce<Candle | null>((p, c) => (!p || c.volumeUsd > p.volumeUsd ? c : p), null);
  const dead = now - lastEnd >= DEAD_AFTER_HOURS * HOUR;
  // A token not yet dead counts only up to its last hour of trading ("last seen alive" censoring). Counting it up to
  // its age would credit a token quiet since hour 2 with 20 hours of trading, which inflated young launch days.
  const lifespanHours = Math.max(0, Math.min(now, lastEnd) - launchAt) / HOUR;
  return {
    mint,
    hour,
    launchAt,
    lifespanHours: Math.round(lifespanHours * 100) / 100,
    dead,
    peakHourUsd: Math.round((peak?.volumeUsd ?? 0) * 100) / 100,
    peakAt: peak?.t ?? null,
    totalVolumeUsd: Math.round(candles.reduce((s, c) => s + c.volumeUsd, 0) * 100) / 100,
    pools,
    checkedAt: now,
  };
}

export interface KmPoint {
  hours: number;
  survival: number;
}

/**
 * Weighted Kaplan-Meier survival. Deaths at a time are taken before
 * censoring at the same time. Returns a step curve starting at (0, 1).
 */
export function kaplanMeier(items: Array<{ hours: number; dead: boolean; weight: number }>): KmPoint[] {
  const times = [...new Set(items.filter((i) => i.dead).map((i) => i.hours))].sort((a, b) => a - b);
  const curve: KmPoint[] = [{ hours: 0, survival: 1 }];
  let s = 1;
  for (const t of times) {
    const atRisk = items.filter((i) => i.hours >= t).reduce((a, i) => a + i.weight, 0);
    const died = items.filter((i) => i.dead && i.hours === t).reduce((a, i) => a + i.weight, 0);
    if (atRisk <= 0) continue;
    s *= 1 - died / atRisk;
    curve.push({ hours: t, survival: s });
  }
  return curve;
}

/** Survival at `hours` on a step curve. */
export function survivalAt(curve: KmPoint[], hours: number): number {
  let s = 1;
  for (const p of curve) {
    if (p.hours <= hours) s = p.survival;
    else break;
  }
  return s;
}

/** First time the curve falls to half or below; null if it never does in the data. */
export function medianHours(curve: KmPoint[]): number | null {
  return curve.find((p) => p.survival <= 0.5)?.hours ?? null;
}

export interface LifespanSummary {
  launchpad: string;
  launchDates: string[];
  sampled: number;
  /** Launches the sample stands for. */
  population: number;
  dead: number;
  medianHours: number | null;
  /** Share alive (still trading) at 1h, 6h, 24h, 72h after launch. */
  at: Record<"h1" | "h6" | "h24" | "h72", number>;
  /** Weighted share that never had one hour with MIN_HOUR_USD of volume. */
  neverActive: number;
  curve: KmPoint[];
}

export function summarizeLifespans(launchpad: string, cohorts: LifespanCohort[]): LifespanSummary | null {
  const items: Array<{ hours: number; dead: boolean; weight: number; never: boolean }> = [];
  let population = 0;
  for (const c of cohorts) {
    const w = new Map(c.hours.map((h) => [h.hour, h.sampled > 0 ? h.total / h.sampled : 0]));
    population += c.hours.reduce((s, h) => s + h.total, 0);
    for (const t of c.tokens) {
      items.push({ hours: t.lifespanHours, dead: t.dead, weight: w.get(t.hour) ?? 0, never: t.dead && t.lifespanHours === 0 });
    }
  }
  if (!items.length) return null;
  const curve = kaplanMeier(items);
  const totalW = items.reduce((s, i) => s + i.weight, 0);
  return {
    launchpad,
    launchDates: cohorts.map((c) => c.launchDate).sort(),
    sampled: items.length,
    population,
    dead: items.filter((i) => i.dead).length,
    medianHours: medianHours(curve),
    at: {
      h1: survivalAt(curve, 1),
      h6: survivalAt(curve, 6),
      h24: survivalAt(curve, 24),
      h72: survivalAt(curve, 72),
    },
    neverActive: totalW > 0 ? items.filter((i) => i.never).reduce((s, i) => s + i.weight, 0) / totalW : 0,
    // Thin the curve for the page: one point per distinct survival step is plenty.
    curve: curve.map((p) => ({ hours: p.hours, survival: Math.round(p.survival * 10_000) / 10_000 })),
  };
}

interface MultiToken {
  attributes: { address: string };
  relationships?: { top_pools?: { data?: Array<{ id: string }> } };
}
interface MultiPool {
  id: string;
  attributes: { address: string; pool_created_at?: string | null };
  relationships?: { dex?: { data?: { id?: string } } };
}

const createdAt = (p: { attributes: { pool_created_at?: string | null } }) =>
  p.attributes.pool_created_at ? Date.parse(p.attributes.pool_created_at) / 1000 : NaN;

export interface MeasureOptions {
  client: ApiClient;
  launchpad: string;
  launchDate: string;
  hours: HourStratum[];
  previous?: LifespanCohort | null;
  now: number;
  perHour?: number;
}

/**
 * Measures (or updates) one launch day's lifespans. Tokens already dead in
 * `previous` are kept as they were; the rest are fetched again.
 */
export async function measureLifespans({
  client,
  launchpad,
  launchDate,
  hours,
  previous,
  now,
  perHour = PER_HOUR,
}: MeasureOptions): Promise<LifespanCohort> {
  const dayStart = Date.parse(`${launchDate}T00:00:00Z`) / 1000;
  const sample = previous
    ? previous.hours.map((h) => ({
        hour: h.hour,
        total: h.total,
        mints: previous.tokens.filter((t) => t.hour === h.hour).map((t) => t.mint),
      }))
    : sampleHours(hours, perHour);
  const hourOf = new Map(sample.flatMap((h) => h.mints.map((m) => [m, h.hour] as const)));
  // Dead tokens are kept from any file measured with real launch times (method 2+): method 3 only changed how
  // tokens not yet dead are counted. Never re-measure dead tokens needlessly: CoinGecko stops returning hourly data
  // for pools dead about a week, so a re-measure would turn a known lifespan into "never traded".
  const keepDead = (previous?.method ?? 1) >= KEEP_DEAD_FROM_METHOD;
  const kept = new Map((keepDead ? (previous?.tokens ?? []) : []).filter((t) => t.dead).map((t) => [t.mint, t]));
  const todo = [...hourOf.keys()].filter((m) => !kept.has(m));

  const lives: TokenLife[] = [...kept.values()];
  for (const batch of chunk(todo, 30)) {
    const res = (await client.get(`/onchain/networks/solana/tokens/multi/${batch.join(",")}`, {
      include: "top_pools",
    })) as { data?: MultiToken[]; included?: MultiPool[] };
    const pools = new Map((res.included ?? []).map((p) => [p.id, p]));
    const byMint = new Map((res.data ?? []).map((t) => [t.attributes.address, t]));

    for (const mint of batch) {
      const hour = hourOf.get(mint)!;
      const tops = (byMint.get(mint)?.relationships?.top_pools?.data ?? [])
        .map((r) => pools.get(r.id))
        .filter((p) => p !== undefined);
      const launchAt = await launchTime(client, mint, tops, dayStart + hour * HOUR + HOUR / 2);

      const lists: Candle[][] = [];
      for (const p of tops) {
        const r = (await client.get(`/onchain/networks/solana/pools/${p.attributes.address}/ohlcv/hour`, {
          aggregate: 1,
          limit: 1000,
          currency: "usd",
        })) as { data?: { attributes?: { ohlcv_list?: number[][] } } };
        lists.push(parseOhlcv(r.data?.attributes?.ohlcv_list));
      }
      lives.push(lifeFromCandles(mint, hour, launchAt, mergeCandles(lists), now, tops.length));
    }
  }

  const sampledPerHour = new Map<number, number>();
  for (const t of lives) sampledPerHour.set(t.hour, (sampledPerHour.get(t.hour) ?? 0) + 1);
  return {
    launchpad,
    launchDate,
    hours: sample.map((h) => ({ hour: h.hour, total: h.total, sampled: sampledPerHour.get(h.hour) ?? 0 })),
    tokens: lives.sort((a, b) => a.hour - b.hour || a.mint.localeCompare(b.mint)),
    measuredAt: new Date(now * 1000).toISOString(),
    method: LIFESPAN_METHOD,
  };
}

/**
 * When the token launched: its launchpad pool's creation time. A graduate's
 * top pools may leave out the launch pool, so then its full pool list is
 * read (one more call). `fallback` is used only if no pool has a time.
 */
async function launchTime(client: ApiClient, mint: string, tops: MultiPool[], fallback: number): Promise<number> {
  const isLaunch = (p: MultiPool) => LAUNCHPAD_IDS.has(p.relationships?.dex?.data?.id ?? "");
  const earliest = (ps: MultiPool[]) => Math.min(...ps.map(createdAt).filter(Number.isFinite));
  const fromTop = earliest(tops.filter(isLaunch));
  if (Number.isFinite(fromTop)) return fromTop;

  const res = (await client.get(`/onchain/networks/solana/tokens/${mint}/pools`, { include: "dex" })) as { data?: MultiPool[] };
  const all = res.data ?? [];
  const fromAll = earliest(all.filter(isLaunch));
  if (Number.isFinite(fromAll)) return fromAll;
  const any = earliest([...all, ...tops]);
  return Number.isFinite(any) ? any : fallback;
}
