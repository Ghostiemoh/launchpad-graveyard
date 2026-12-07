import { describe, expect, it } from "vitest";
import { isMint, parseTokenPools, tokenOdds } from "./odds";
import type { BoardRow } from "./board";

const MINT = "6j297FWgCNdkzfpCeUdoXKPvGeXJDyF4GgN3rng9pump";

// Shape of /onchain/networks/solana/tokens/{mint}/pools?include=dex,base_token (graduated pump.fun token).
const pools = {
  data: [
    {
      id: "solana_PoolSwap",
      attributes: {
        name: "q/acc / SOL",
        pool_created_at: "2026-12-04T02:09:59Z",
        reserve_in_usd: "1095.77",
        volume_usd: { h24: "640.5" },
        transactions: { h24: { buys: 7, sells: 5 } },
      },
      relationships: { dex: { data: { id: "pumpswap" } }, base_token: { data: { id: `solana_${MINT}` } } },
    },
    {
      id: "solana_PoolCurve",
      attributes: {
        name: "q/acc / SOL",
        pool_created_at: "2026-12-04T02:09:59Z",
        reserve_in_usd: "0.0",
        volume_usd: { h24: "0.0" },
        transactions: { h24: { buys: 0, sells: 0 } },
      },
      relationships: { dex: { data: { id: "pump-fun" } }, base_token: { data: { id: `solana_${MINT}` } } },
    },
  ],
  included: [{ id: `solana_${MINT}`, type: "token", attributes: { name: "q/acc", symbol: "QACC" } }],
};

describe("isMint", () => {
  it("accepts base58 Solana addresses and rejects anything else", () => {
    expect(isMint(MINT)).toBe(true);
    expect(isMint("So11111111111111111111111111111111111111112")).toBe(true);
    expect(isMint("0xabc")).toBe(false);
    expect(isMint("6j297FWgCNdkzfpCeUdoXKPvGeXJDyF4GgN3rng9pum0")).toBe(false); // 0 is not base58
    expect(isMint("")).toBe(false);
    expect(isMint(`${MINT}; drop`)).toBe(false);
  });
});

describe("parseTokenPools", () => {
  it("finds the launchpad, launch time, name and activity summed across pools", () => {
    const t = parseTokenPools(MINT, pools);
    expect(t).toMatchObject({
      mint: MINT,
      name: "q/acc",
      symbol: "QACC",
      launchpad: "pump-fun",
      launchedAt: "2026-12-04T02:09:59Z",
    });
    expect(t.snapshot).toMatchObject({ address: MINT, trades24h: 12, graduated: true });
    expect(t.snapshot.totalReserveUsd).toBeCloseTo(1095.77, 2);
    expect(t.snapshot.volume24hUsd).toBeCloseTo(640.5, 2);
  });

  it("reports no launchpad when no pool is on a tracked launchpad", () => {
    const other = JSON.parse(JSON.stringify(pools));
    other.data = [other.data[0]]; // pumpswap only
    expect(parseTokenPools(MINT, other).launchpad).toBeNull();
  });

  it("handles a token with no pools", () => {
    const t = parseTokenPools(MINT, { data: [] });
    expect(t).toMatchObject({ launchpad: null, launchedAt: null, name: null });
    expect(t.snapshot.trades24h).toBe(0);
  });
});

const row: BoardRow = {
  launchpad: "pump-fun",
  name: "Pump.fun",
  points: [1, 2, 3, 5].map((ageDays, i) => ({
    ageDays,
    launchDate: "2026-12-01",
    source: "registry" as const,
    rate: [0.2, 0.02, 0.01, 0.005][i],
    low: 0,
    high: 1,
    sampled: 1000,
    population: 30000,
    weighted: true,
  })),
};

describe("tokenOdds", () => {
  it("uses the plain curve for a token under a day old", () => {
    const o = tokenOdds({ ageDays: 0.4, alive: true }, row);
    expect(o.basis).toBe("from-launch");
    expect(o.curve.map((c) => [c.day, c.probability])).toEqual([
      [1, 0.2],
      [2, 0.02],
      [3, 0.01],
      [5, 0.005],
    ]);
  });

  it("conditions on survival so far for an older live token", () => {
    const o = tokenOdds({ ageDays: 2.5, alive: true }, row);
    expect(o.basis).toBe("given-alive-now");
    // Alive at day 2 (rate 0.02): day 3 = 0.01/0.02, day 5 = 0.005/0.02
    expect(o.curve).toEqual([
      { day: 3, probability: 0.5, source: "curve" },
      { day: 5, probability: 0.25, source: "curve" },
    ]);
  });

  it("treats survival as non-increasing, so noisy later days can't lift the odds", () => {
    // Real 7 Dec shape: different launch days at each age make the tail bump up (0.2% -> 0.3% -> 0.35%).
    const noisy: BoardRow = {
      ...row,
      points: [
        { ...row.points[0], ageDays: 1, rate: 0.17 },
        { ...row.points[0], ageDays: 3, rate: 0.002 },
        { ...row.points[0], ageDays: 4, rate: 0.003 },
        { ...row.points[0], ageDays: 5, rate: 0.0035 },
      ],
    };
    const o = tokenOdds({ ageDays: 3.1, alive: true }, noisy);
    expect(o.curve).toEqual([
      { day: 4, probability: 1, source: "curve" },
      { day: 5, probability: 1, source: "curve" },
    ]);
    expect(o.flatTail).toBe(true);

    const young = tokenOdds({ ageDays: 0.5, alive: true }, noisy);
    expect(young.curve.map((c) => c.probability)).toEqual([0.17, 0.002, 0.002, 0.002]);
  });

  it("does not flag a flat tail when the curve keeps falling", () => {
    expect(tokenOdds({ ageDays: 2.5, alive: true }, row).flatTail).toBe(false);
  });

  it("says a dead token is already dead and gives no odds", () => {
    const o = tokenOdds({ ageDays: 3.5, alive: false }, row);
    expect(o.basis).toBe("already-dead");
    expect(o.curve).toEqual([]);
  });

  it("prefers measured follow-ups of the same tokens when enough back them", () => {
    const measured = [
      { launchpad: "pump-fun", from: 2, to: 3, aliveAtFrom: 120, stillAlive: 60, cohorts: 3, rate: 0.5, low: 0.41, high: 0.59 },
      // too few tokens: falls back to the curve
      { launchpad: "pump-fun", from: 2, to: 5, aliveAtFrom: 12, stillAlive: 3, cohorts: 1, rate: 0.25, low: 0.09, high: 0.53 },
      // other launchpad: ignored
      { launchpad: "meteora-dbc", from: 2, to: 3, aliveAtFrom: 500, stillAlive: 5, cohorts: 3, rate: 0.01, low: 0, high: 0.02 },
    ];
    const o = tokenOdds({ ageDays: 2.4, alive: true }, row, measured);
    expect(o.curve).toEqual([
      { day: 3, probability: 0.5, source: "measured", tokens: 120 },
      { day: 5, probability: 0.25, source: "curve" },
    ]);
    expect(o.measuredAny).toBe(true);
  });

  it("marks curve-only odds as such", () => {
    const o = tokenOdds({ ageDays: 2.5, alive: true }, row, []);
    expect(o.measuredAny).toBe(false);
    expect(o.curve.every((c) => c.source === "curve")).toBe(true);
  });

  it("returns an empty curve past the oldest tracked day", () => {
    expect(tokenOdds({ ageDays: 9, alive: true }, row).curve).toEqual([]);
  });
});
