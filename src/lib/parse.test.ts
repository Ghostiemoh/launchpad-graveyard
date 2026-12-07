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

  it("falls back to summed top-pool liquidity and volume when token totals are null", () => {
    // Real case (bags-fm, 7 Dec 2026): fresh tokens come back with null totals
    // while their pools carry the numbers.
    const res = {
      data: [
        {
          id: "solana_TokC",
          type: "token",
          attributes: {
            address: "TokC",
            total_reserve_in_usd: null,
            volume_usd: { h24: null },
            launchpad_details: { completed: false },
          },
          relationships: {
            top_pools: { data: [{ id: "solana_PC1", type: "pool" }, { id: "solana_PC2", type: "pool" }] },
          },
        },
      ],
      included: [
        {
          id: "solana_PC1",
          type: "pool",
          attributes: { reserve_in_usd: "1199790.24", volume_usd: { h24: "648.67" }, transactions: { h24: { buys: 67, sells: 21 } } },
        },
        {
          id: "solana_PC2",
          type: "pool",
          attributes: { reserve_in_usd: "100", volume_usd: { h24: "1.33" }, transactions: { h24: { buys: 1, sells: 0 } } },
        },
      ],
    };
    const [c] = parseTokenMulti(res);
    expect(c.totalReserveUsd).toBeCloseTo(1199890.24, 2);
    expect(c.volume24hUsd).toBeCloseTo(650, 2);
    expect(c.trades24h).toBe(89);
  });

  it("prefers token totals over pool sums when both exist", () => {
    const res = {
      data: [
        {
          id: "solana_TokD",
          type: "token",
          attributes: { address: "TokD", total_reserve_in_usd: "5000", volume_usd: { h24: "900" } },
          relationships: { top_pools: { data: [{ id: "solana_PD", type: "pool" }] } },
        },
      ],
      included: [
        { id: "solana_PD", type: "pool", attributes: { reserve_in_usd: "10", volume_usd: { h24: "1" } } },
      ],
    };
    const [d] = parseTokenMulti(res);
    expect(d.totalReserveUsd).toBe(5000);
    expect(d.volume24hUsd).toBe(900);
  });

  it("returns an empty list for an empty response", () => {
    expect(parseTokenMulti({ data: [] })).toEqual([]);
  });
});
