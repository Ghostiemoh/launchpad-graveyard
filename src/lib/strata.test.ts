import { describe, expect, it } from "vitest";
import { countWindow, gatherHours, weightedSurvival, type HourStratum } from "./strata";
import type { ApiClient } from "./collect";
import { DEFAULT_RULE, type TokenSnapshot } from "./survival";

/** Fake megafilter: window hourMin -> total pools in that hour; pages of 20. */
function fakeClient(totals: Record<number, number>) {
  let calls = 0;
  const client: ApiClient = {
    get: async (_path, params) => {
      calls++;
      const total = totals[Number(params!.pool_created_hour_min)] ?? 0;
      const page = Number(params!.page);
      const start = (page - 1) * 20;
      const n = Math.max(0, Math.min(20, total - start));
      const h = params!.pool_created_hour_min;
      return {
        data: Array.from({ length: n }, (_, i) => ({
          relationships: { base_token: { data: { id: `solana_h${h}_${start + i}` } } },
        })),
      };
    },
  };
  return { client, calls: () => calls };
}

describe("countWindow", () => {
  it.each([0, 7, 20, 21, 59, 60, 1823, 2169])("counts %i pools exactly", async (total) => {
    const { client } = fakeClient({ 5: total });
    expect(await countWindow(client, "pump-fun", { hourMin: 5, hourMax: 6 })).toBe(total);
  });

  it("uses a binary search, not a full page walk", async () => {
    const { client, calls } = fakeClient({ 5: 2169 });
    await countWindow(client, "pump-fun", { hourMin: 5, hourMax: 6 });
    expect(calls()).toBeLessThan(20); // a walk would need 109 pages
  });
});

describe("gatherHours", () => {
  it("records each hour's sampled mints and its true total", async () => {
    const { client } = fakeClient({ 10: 300, 11: 5 });
    const hours = await gatherHours({
      client,
      launchpad: "letsbonk-fun",
      windows: [
        { hourMin: 10, hourMax: 11 },
        { hourMin: 11, hourMax: 12 },
      ],
      pagesPerWindow: 3,
    });
    expect(hours[0]).toMatchObject({ hour: 0, total: 300 });
    expect(hours[0].mints).toHaveLength(60);
    expect(hours[1]).toMatchObject({ hour: 1, total: 5 });
    expect(hours[1].mints).toHaveLength(5);
  });

  it("computes each hour's window just before querying it", async () => {
    const { client } = fakeClient({ 10: 3, 11: 4 });
    const asked: number[] = [];
    const hours = await gatherHours({
      client,
      launchpad: "pump-fun",
      hours: 2,
      windows: (h) => {
        asked.push(h);
        return { hourMin: 10 + h, hourMax: 11 + h };
      },
      pagesPerWindow: 1,
    });
    expect(asked).toEqual([0, 1]);
    expect(hours.map((x) => x.total)).toEqual([3, 4]);
  });
});

describe("weightedSurvival", () => {
  const tok = (address: string, alive: boolean): TokenSnapshot => ({
    address,
    totalReserveUsd: 5000,
    volume24hUsd: 2000,
    trades24h: alive ? 50 : 0,
    graduated: false,
  });

  it("weights each hour by its true size, not its sample size", () => {
    // Burst hour: 300 launches, 10 sampled, 0 alive. Quiet hour: 10 launches, 10 sampled, 5 alive.
    const hours: HourStratum[] = [
      { hour: 0, total: 300, mints: Array.from({ length: 10 }, (_, i) => `b${i}`) },
      { hour: 1, total: 10, mints: Array.from({ length: 10 }, (_, i) => `q${i}`) },
    ];
    const tokens = [
      ...hours[0].mints.map((m) => tok(m, false)),
      ...hours[1].mints.map((m, i) => tok(m, i < 5)),
    ];
    const r = weightedSurvival(hours, tokens, DEFAULT_RULE);
    // Unweighted would say 5/20 = 25%. True: (300*0 + 10*0.5) / 310 = 1.6%.
    expect(r.rate).toBeCloseTo(5 / 310, 5);
    expect(r.alive).toBe(5);
    expect(r.total).toBe(20);
    expect(r.population).toBe(310);
    expect(r.low!).toBeGreaterThanOrEqual(0);
    expect(r.high!).toBeGreaterThan(r.rate!);
    expect(r.high!).toBeLessThanOrEqual(1);
  });

  it("matches the plain rate when every hour is fully sampled", () => {
    const hours: HourStratum[] = [
      { hour: 0, total: 2, mints: ["a", "b"] },
      { hour: 1, total: 2, mints: ["c", "d"] },
    ];
    const r = weightedSurvival(hours, [tok("a", true), tok("b", false), tok("c", false), tok("d", false)], DEFAULT_RULE);
    expect(r.rate).toBeCloseTo(0.25, 10);
  });

  it("gives a non-zero upper bound when nothing survives", () => {
    const hours: HourStratum[] = [{ hour: 0, total: 100, mints: ["a", "b", "c"] }];
    const r = weightedSurvival(hours, [tok("a", false), tok("b", false), tok("c", false)], DEFAULT_RULE);
    expect(r.rate).toBe(0);
    expect(r.high!).toBeGreaterThan(0);
  });

  it("returns nulls for an empty cohort", () => {
    const r = weightedSurvival([{ hour: 0, total: 0, mints: [] }], [], DEFAULT_RULE);
    expect(r).toMatchObject({ rate: null, low: null, high: null, total: 0, population: 0 });
  });
});
