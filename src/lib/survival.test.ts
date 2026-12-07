import { describe, expect, it } from "vitest";
import { DEFAULT_RULE, isAlive, survivalRate, type TokenSnapshot } from "./survival";

const token = (over: Partial<TokenSnapshot> = {}): TokenSnapshot => ({
  address: "Mint111",
  totalReserveUsd: 2_000,
  volume24hUsd: 1_000,
  trades24h: 50,
  graduated: false,
  ...over,
});

describe("isAlive", () => {
  it("passes a token that clears every threshold", () => {
    expect(isAlive(token(), DEFAULT_RULE)).toBe(true);
  });

  it("fails a token with too few trades", () => {
    expect(isAlive(token({ trades24h: 9 }), DEFAULT_RULE)).toBe(false);
  });

  it("fails a token with too little volume", () => {
    expect(isAlive(token({ volume24hUsd: 499 }), DEFAULT_RULE)).toBe(false);
  });

  it("fails a token with too little liquidity", () => {
    expect(isAlive(token({ totalReserveUsd: 999 }), DEFAULT_RULE)).toBe(false);
  });

  it("treats thresholds as inclusive", () => {
    const edge = token({ trades24h: 10, volume24hUsd: 500, totalReserveUsd: 1_000 });
    expect(isAlive(edge, DEFAULT_RULE)).toBe(true);
  });

  it("respects a custom rule", () => {
    const strict = { minTrades24h: 100, minVolume24hUsd: 0, minLiquidityUsd: 0 };
    expect(isAlive(token({ trades24h: 50 }), strict)).toBe(false);
  });
});

describe("survivalRate", () => {
  it("returns null rate for an empty cohort", () => {
    const r = survivalRate([], DEFAULT_RULE);
    expect(r).toEqual({ alive: 0, total: 0, rate: null, low: null, high: null });
  });

  it("counts alive tokens and computes the rate", () => {
    const tokens = [token(), token(), token({ trades24h: 0 }), token({ trades24h: 0 })];
    const r = survivalRate(tokens, DEFAULT_RULE);
    expect(r.alive).toBe(2);
    expect(r.total).toBe(4);
    expect(r.rate).toBe(0.5);
  });

  it("gives a 95% Wilson interval that brackets the rate", () => {
    // 20 alive of 100: Wilson 95% interval is about [0.1333, 0.2888]
    const tokens = [
      ...Array.from({ length: 20 }, () => token()),
      ...Array.from({ length: 80 }, () => token({ trades24h: 0 })),
    ];
    const r = survivalRate(tokens, DEFAULT_RULE);
    expect(r.low).toBeCloseTo(0.1333, 3);
    expect(r.high).toBeCloseTo(0.2888, 3);
  });

  it("keeps the interval inside [0, 1] when nothing survives", () => {
    const r = survivalRate([token({ trades24h: 0 }), token({ trades24h: 0 })], DEFAULT_RULE);
    expect(r.rate).toBe(0);
    expect(r.low).toBe(0);
    expect(r.high).toBeGreaterThan(0);
    expect(r.high).toBeLessThanOrEqual(1);
  });
});
