import { describe, expect, it } from "vitest";
import { parseTokenMulti } from "./parse";

// Trimmed from a real /networks/solana/tokens/multi/{addrs}?include=top_pools response.
const fixture = {
  data: [
    {
      id: "solana_TokA",
      type: "token",
      attributes: {
        address: "TokA",
        total_reserve_in_usd: "1414.6260748",
        volume_usd: { h24: "74091.79" },
        launchpad_details: { graduation_percentage: 3.73, completed: false, completed_at: null },
      },
      relationships: {
        top_pools: { data: [{ id: "solana_PoolA1", type: "pool" }, { id: "solana_PoolA2", type: "pool" }] },
      },
    },
    {
      id: "solana_TokB",
      type: "token",
      attributes: {
        address: "TokB",
        total_reserve_in_usd: null,
        volume_usd: { h24: null },
        launchpad_details: { graduation_percentage: 100, completed: true, completed_at: "2026-12-01T00:00:00Z" },
      },
      relationships: { top_pools: { data: [] } },
    },
  ],
  included: [
    { id: "solana_PoolA1", type: "pool", attributes: { transactions: { h24: { buys: 3503, sells: 11980 } } } },
    { id: "solana_PoolA2", type: "pool", attributes: { transactions: { h24: { buys: 10, sells: 5 } } } },
  ],
};

describe("parseTokenMulti", () => {
  it("maps liquidity, volume and graduation per token", () => {
    const [a] = parseTokenMulti(fixture);
    expect(a.address).toBe("TokA");
    expect(a.totalReserveUsd).toBeCloseTo(1414.626, 2);
    expect(a.volume24hUsd).toBeCloseTo(74091.79, 2);
    expect(a.graduated).toBe(false);
  });

  it("sums 24h buys and sells across the token's top pools", () => {
    const [a] = parseTokenMulti(fixture);
    expect(a.trades24h).toBe(3503 + 11980 + 10 + 5);
  });

  it("treats missing numbers as zero and reads graduation", () => {
    const [, b] = parseTokenMulti(fixture);
    expect(b.totalReserveUsd).toBe(0);
    expect(b.volume24hUsd).toBe(0);
    expect(b.trades24h).toBe(0);
    expect(b.graduated).toBe(true);
  });

  it("returns an empty list for an empty response", () => {
    expect(parseTokenMulti({ data: [] })).toEqual([]);
  });
});
