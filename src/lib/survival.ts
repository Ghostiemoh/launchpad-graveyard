export interface TokenSnapshot {
  address: string;
  totalReserveUsd: number;
  volume24hUsd: number;
  trades24h: number;
  graduated: boolean;
}

export interface AliveRule {
  minTrades24h: number;
  minVolume24hUsd: number;
  minLiquidityUsd: number;
}

/**
 * Activity-first defaults. Bonding-curve pools hold little liquidity even when
 * busy, so a high liquidity bar would mark live pump.fun tokens as dead.
 */
export const DEFAULT_RULE: AliveRule = {
  minTrades24h: 10,
  minVolume24hUsd: 500,
  minLiquidityUsd: 1_000,
};

export function isAlive(t: TokenSnapshot, rule: AliveRule): boolean {
  return (
    t.trades24h >= rule.minTrades24h &&
    t.volume24hUsd >= rule.minVolume24hUsd &&
    t.totalReserveUsd >= rule.minLiquidityUsd
  );
}

export interface SurvivalResult {
  alive: number;
  total: number;
  rate: number | null;
  low: number | null;
  high: number | null;
}

const Z_95 = 1.959964;

/** Wilson score interval: stays inside [0, 1] and behaves at 0% and 100%. */
export function wilson(successes: number, n: number): { low: number; high: number } {
  const p = successes / n;
  const z2 = Z_95 * Z_95;
  const denom = 1 + z2 / n;
  const centre = (p + z2 / (2 * n)) / denom;
  const half = (Z_95 * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / denom;
  return { low: Math.max(0, centre - half), high: Math.min(1, centre + half) };
}

export function survivalRate(tokens: TokenSnapshot[], rule: AliveRule): SurvivalResult {
  const total = tokens.length;
  if (total === 0) return { alive: 0, total: 0, rate: null, low: null, high: null };
  const alive = tokens.filter((t) => isAlive(t, rule)).length;
  const { low, high } = wilson(alive, total);
  return { alive, total, rate: alive / total, low, high };
}
