import { describe, expect, it } from "vitest";
import { graduationStats } from "./graduation";
import { DEFAULT_RULE, type TokenSnapshot } from "./survival";

const tok = (graduated: boolean, alive: boolean, reserve = alive ? 5_000 : 2_000): TokenSnapshot => ({
  address: Math.random().toString(36),
  graduated,
  totalReserveUsd: reserve,
  volume24hUsd: alive ? 1_000 : 0,
  trades24h: alive ? 50 : 0,
});

describe("graduationStats", () => {
  it("pools cohorts aged 3+ days and splits alive by graduation", () => {
    const s = graduationStats(
      [
        { launchpad: "pump-fun", ageDays: 4, source: "registry", tokens: [tok(true, true), tok(true, false, 5), tok(false, true), tok(false, false)] },
        { launchpad: "pump-fun", ageDays: 6, source: "registry", tokens: [tok(false, false)] },
        { launchpad: "pump-fun", ageDays: 1, source: "registry", tokens: [tok(true, true)] },
        { launchpad: "pump-fun", ageDays: 30, source: "chain", tokens: [tok(true, true)] },
      ],
      DEFAULT_RULE,
    );
    expect(s).toEqual([
      { launchpad: "pump-fun", ages: [4, 6], total: 5, graduated: 2, hollow: 1, graduatesAlive: 1, othersAlive: 1 },
    ]);
  });

  it("skips cohorts without token lists", () => {
    expect(graduationStats([{ launchpad: "x", ageDays: 5, source: "registry" }], DEFAULT_RULE)).toEqual([]);
  });
});
