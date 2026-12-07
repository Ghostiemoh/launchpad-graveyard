/**
 * Token lookup: where a token launched, how old it is, whether it is alive
 * now, and its odds of still being alive later, from its launchpad's curve.
 */
import type { BoardRow } from "./board";
import { LAUNCHPADS } from "./launchpads";
import type { TokenSnapshot } from "./survival";

const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
export const isMint = (s: string) => BASE58.test(s);

const LAUNCHPAD_IDS = new Set<string>(LAUNCHPADS.map((l) => l.id));

interface PoolResource {
  attributes: {
    name?: string;
    pool_created_at?: string | null;
    reserve_in_usd?: string | null;
    volume_usd?: { h24?: string | null };
    transactions?: { h24?: { buys?: number; sells?: number } };
  };
  relationships?: { dex?: { data?: { id?: string } } };
}

export interface TokenPoolsResponse {
  data: PoolResource[];
  included?: Array<{ id: string; type?: string; attributes?: { name?: string; symbol?: string } }>;
}

export interface TokenInfo {
  mint: string;
  name: string | null;
  symbol: string | null;
  launchpad: string | null;
  launchedAt: string | null;
  snapshot: TokenSnapshot;
}

const num = (v: string | number | null | undefined) => {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
};

/** Parses /onchain/networks/solana/tokens/{mint}/pools?include=dex,base_token. */
export function parseTokenPools(mint: string, res: TokenPoolsResponse): TokenInfo {
  const pools = res.data ?? [];
  const dexOf = (p: PoolResource) => p.relationships?.dex?.data?.id ?? "";
  const launchPools = pools
    .filter((p) => LAUNCHPAD_IDS.has(dexOf(p)))
    .sort((a, b) => (a.attributes.pool_created_at ?? "").localeCompare(b.attributes.pool_created_at ?? ""));
  const launch = launchPools[0];

  const created = pools.map((p) => p.attributes.pool_created_at).filter((t): t is string => Boolean(t)).sort();
  const token = res.included?.find((i) => i.id === `solana_${mint}`)?.attributes;

  const sum = (pick: (p: PoolResource) => number) => pools.reduce((s, p) => s + pick(p), 0);

  return {
    mint,
    name: token?.name ?? null,
    symbol: token?.symbol ?? null,
    launchpad: launch ? dexOf(launch) : null,
    launchedAt: launch?.attributes.pool_created_at ?? created[0] ?? null,
    snapshot: {
      address: mint,
      totalReserveUsd: sum((p) => num(p.attributes.reserve_in_usd)),
      volume24hUsd: sum((p) => num(p.attributes.volume_usd?.h24)),
      trades24h: sum((p) => num(p.attributes.transactions?.h24?.buys) + num(p.attributes.transactions?.h24?.sells)),
      // Trading outside the launchpad (e.g. pumpswap after a pump.fun launch) means it graduated.
      graduated: Boolean(launch) && pools.some((p) => !LAUNCHPAD_IDS.has(dexOf(p))),
    },
  };
}

export type OddsBasis = "from-launch" | "given-alive-now" | "already-dead";

export interface TokenOdds {
  basis: OddsBasis;
  curve: Array<{ day: number; probability: number }>;
  /** Today's curve doesn't fall after this token's age, so the odds can't separate later days. */
  flatTail: boolean;
}

/**
 * Odds of being alive at each later tracked day. The curve is forced to be
 * non-increasing first: each age comes from a different launch day, so noise
 * can make a later day look higher, but one cohort's survival never rises.
 * Under a day old: the curve itself. Older and alive: conditional on surviving
 * so far, curve(T) / curve(age). Dead now: no odds.
 */
export function tokenOdds({ ageDays, alive }: { ageDays: number; alive: boolean }, row: BoardRow): TokenOdds {
  if (!alive) return { basis: "already-dead", curve: [], flatTail: false };

  let floor = Infinity;
  const monotone = row.points.map((p) => {
    floor = Math.min(floor, p.rate);
    return { day: p.ageDays, rate: floor };
  });
  const later = monotone.filter((p) => p.day > ageDays);

  if (ageDays < 1) {
    return { basis: "from-launch", curve: later.map((p) => ({ day: p.day, probability: p.rate })), flatTail: false };
  }

  const reached = monotone.filter((p) => p.day <= ageDays);
  const base = reached[reached.length - 1]?.rate ?? 0;
  const curve = later.map((p) => ({ day: p.day, probability: base > 0 ? Math.min(1, p.rate / base) : p.rate }));
  return { basis: "given-alive-now", curve, flatTail: curve.length > 0 && curve.every((c) => c.probability >= 1) };
}
