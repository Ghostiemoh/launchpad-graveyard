/**
 * One token's "death certificate": where it launched, when it last traded
 * for real, how many hours it lived, its busiest hour, and how its life
 * compares with every other launch from the same launchpad.
 */
import type { ApiClient } from "./collect";
import { pct } from "./format";
import { holdOdds, type HoldCurve, type HoldOdds } from "./hold";
import { lastActiveEnd, lifeFromCandles, mergeCandles, parseOhlcv, survivalAt, type KmPoint, type TokenLife } from "./lifespan";
import { LAUNCHPADS } from "./launchpads";
import { parseTokenPools, type TokenInfo, type TokenPoolsResponse } from "./odds";

const LAUNCHPAD_IDS = new Set<string>(LAUNCHPADS.map((l) => l.id));
const MAX_POOLS = 3;

export interface Certificate extends TokenInfo {
  launchpadName: string | null;
  life: TokenLife | null;
  /** End of the last hour with real volume, unix seconds; null if it never had one. */
  lastActiveAt: number | null;
  /** Share of the launchpad's launches that stopped trading sooner (from the lifespan curve). */
  outlived: number | null;
  /** For a token still trading: odds it is still trading a day from now. */
  hold: HoldOdds | null;
}

type Pool = TokenPoolsResponse["data"][number] & { attributes: { address?: string } };

/** The launch pool first, then the busiest other pools, at most MAX_POOLS. */
export function pickPools(pools: Pool[]): string[] {
  const dex = (p: Pool) => p.relationships?.dex?.data?.id ?? "";
  const reserve = (p: Pool) => Number(p.attributes.reserve_in_usd ?? 0) || 0;
  const launch = pools
    .filter((p) => LAUNCHPAD_IDS.has(dex(p)))
    .sort((a, b) => (a.attributes.pool_created_at ?? "").localeCompare(b.attributes.pool_created_at ?? ""))[0];
  const rest = pools.filter((p) => p !== launch).sort((a, b) => reserve(b) - reserve(a));
  return [launch, ...rest]
    .filter((p): p is Pool => Boolean(p?.attributes.address))
    .slice(0, MAX_POOLS)
    .map((p) => p.attributes.address!);
}

export async function buildCertificate(
  client: ApiClient,
  mint: string,
  now: number,
  curves: Record<string, KmPoint[]> = {},
  holdCurves: Record<string, HoldCurve> = {},
): Promise<Certificate> {
  const res = (await client.get(`/onchain/networks/solana/tokens/${mint}/pools`, {
    include: "dex,base_token",
  })) as TokenPoolsResponse;
  const info = parseTokenPools(mint, res);
  const launchpadName = LAUNCHPADS.find((l) => l.id === info.launchpad)?.name ?? null;
  const launchAt = info.launchedAt ? Date.parse(info.launchedAt) / 1000 : NaN;
  if (!Number.isFinite(launchAt)) return { ...info, launchpadName, life: null, lastActiveAt: null, outlived: null, hold: null };

  const lists = [];
  for (const address of pickPools((res.data ?? []) as Pool[])) {
    const r = (await client.get(`/onchain/networks/solana/pools/${address}/ohlcv/hour`, {
      aggregate: 1,
      limit: 1000,
      currency: "usd",
    })) as { data?: { attributes?: { ohlcv_list?: number[][] } } };
    lists.push(parseOhlcv(r.data?.attributes?.ohlcv_list));
  }
  const candles = mergeCandles(lists);
  const life = lifeFromCandles(mint, new Date(launchAt * 1000).getUTCHours(), launchAt, candles, now, lists.length);
  // The last active hour ends on the hour; lifespanHours is rounded, so snap back to it.
  const lastActiveAt =
    life.dead && life.lifespanHours > 0 ? Math.round((launchAt + life.lifespanHours * 3_600) / 3_600) * 3_600 : null;
  const curve = info.launchpad ? curves[info.launchpad] : undefined;
  return {
    ...info,
    launchpadName,
    life,
    lastActiveAt,
    outlived: curve ? 1 - survivalAt(curve, life.lifespanHours) : null,
    hold: life.dead
      ? null
      : holdOdds(info.launchpad ? holdCurves[info.launchpad] : null, {
          ageHours: Math.max(0, now - launchAt) / 3_600,
          // The current hour's candle ends in the future, so cap at its age.
          livedHours: Math.max(0, Math.min(now, lastActiveEnd(candles, launchAt) ?? launchAt) - launchAt) / 3_600,
        }),
  };
}

/** "3 hours", "2 days", "under an hour". */
export function lifespanText(hours: number): string {
  if (hours < 1) return "under an hour";
  if (hours < 48) return `${Math.round(hours)} hour${Math.round(hours) === 1 ? "" : "s"}`;
  return `${Math.round(hours / 24)} days`;
}

/** "longer than 79%", but never "100%": the top of the curve reads "more than 99%". */
export function outlivedText(share: number): string {
  if (share >= 0.995) return "more than 99%";
  return pct(share);
}
