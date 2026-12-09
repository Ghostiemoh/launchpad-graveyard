import { describe, expect, it } from "vitest";
import { cliffAge, listedShare, measureIndexBias } from "./indexBias";
import { DEFAULT_RULE } from "./survival";

const pts = (counts: Record<number, number>) => Object.entries(counts).map(([a, pools]) => ({ ageDays: Number(a), pools }));

describe("listedShare", () => {
  it("measures each age against the average young hour", () => {
    const s = listedShare(pts({ 1: 100, 3: 100, 6: 100, 7: 25, 30: 0 }));
    expect(s.map((p) => p.share)).toEqual([1, 1, 1, 0.25, 0]);
  });

  it("caps at 1 when an older hour happens to be busier", () => {
    expect(listedShare(pts({ 1: 50, 2: 150, 8: 200 }))[2].share).toBe(1);
  });

  it("returns zero shares when there were no young pools", () => {
    expect(listedShare(pts({ 8: 3 }))[0].share).toBe(0);
  });
});

describe("cliffAge", () => {
  it("is the first age below half the young count", () => {
    expect(cliffAge(pts({ 1: 2030, 4: 2233, 6: 1931, 7: 244, 8: 94 }))).toBe(7);
  });

  it("is null when the index never drops below half", () => {
    expect(cliffAge(pts({ 1: 10, 7: 9 }))).toBeNull();
  });
});

describe("measureIndexBias", () => {
  it("counts listed pools per age and scores a naive cohort", async () => {
    const calls: string[] = [];
    const pool = (mint: string) => ({ relationships: { base_token: { data: { id: `solana_${mint}` } } } });
    const client = {
      async get(path: string, params?: Record<string, string | number>) {
        calls.push(path);
        if (path === "/onchain/pools/megafilter") {
          const age = Number(params!.pool_created_hour_min);
          // 3 pools while young, 1 once older than a week
          const mints = age < 7 * 24 ? ["a", "b", "c"] : ["a"];
          return { data: Number(params!.page) === 1 ? mints.map(pool) : [] };
        }
        return {
          data: [
            {
              id: "solana_a",
              attributes: { address: "a", total_reserve_in_usd: "5000", volume_usd: { h24: "900" } },
              relationships: { top_pools: { data: [{ id: "p", type: "pool" }] } },
            },
          ],
          included: [{ id: "p", type: "pool", attributes: { transactions: { h24: { buys: 8, sells: 4 } } } }],
        };
      },
    };

    const r = await measureIndexBias({
      client,
      launchpads: ["pump-fun"],
      ages: [1, 8],
      naive: [{ launchpad: "pump-fun", ageDays: 8, pagesPerHour: 3, sampled: false }],
      rule: DEFAULT_RULE,
      now: new Date("2026-12-09T00:00:00Z"),
    });

    expect(r.listed["pump-fun"]).toEqual([
      { ageDays: 1, pools: 3 },
      { ageDays: 8, pools: 1 },
    ]);
    expect(r.naive[0]).toMatchObject({ listed: 1, alive: 1, rate: 1, sampled: false });
    expect(r.measuredAt).toBe("2026-12-09T00:00:00.000Z");
  });
});
