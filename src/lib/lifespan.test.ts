import { describe, expect, it } from "vitest";
import {
  LIFESPAN_METHOD,
  kaplanMeier,
  lifeFromCandles,
  measureLifespans,
  medianHours,
  mergeCandles,
  parseOhlcv,
  sampleHours,
  summarizeLifespans,
  survivalAt,
  type LifespanCohort,
} from "./lifespan";

const H = 3_600;
const T0 = Date.parse("2026-12-03T00:00:00Z") / 1000;

describe("sampleHours", () => {
  it("spreads picks evenly through each hour and keeps the true count", () => {
    const mints = Array.from({ length: 60 }, (_, i) => `m${i}`);
    const [h] = sampleHours([{ hour: 5, total: 1200, mints }], 4);
    expect(h).toEqual({ hour: 5, total: 1200, mints: ["m0", "m15", "m30", "m45"] });
  });

  it("takes everything when the hour has fewer than asked", () => {
    expect(sampleHours([{ hour: 0, total: 2, mints: ["a", "b"] }], 8)[0].mints).toEqual(["a", "b"]);
  });
});

describe("candles", () => {
  it("parses volume from the sixth column", () => {
    expect(parseOhlcv([[100, 1, 2, 0.5, 1.5, 42]])).toEqual([{ t: 100, volumeUsd: 42 }]);
    expect(parseOhlcv(undefined)).toEqual([]);
  });

  it("sums the same hour across pools", () => {
    expect(
      mergeCandles([
        [{ t: 2, volumeUsd: 5 }, { t: 1, volumeUsd: 1 }],
        [{ t: 2, volumeUsd: 7 }],
      ]),
    ).toEqual([
      { t: 1, volumeUsd: 1 },
      { t: 2, volumeUsd: 12 },
    ]);
  });
});

describe("lifeFromCandles", () => {
  const launch = T0 + 10 * 60;

  it("ends at the last active hour and is dead after a quiet day", () => {
    const c = [
      { t: T0, volumeUsd: 4_500 },
      { t: T0 + H, volumeUsd: 300 },
      { t: T0 + 2 * H, volumeUsd: 10 }, // below the bar
    ];
    const life = lifeFromCandles("m", 0, launch, c, T0 + 5 * 24 * H, 1);
    expect(life.dead).toBe(true);
    expect(life.lifespanHours).toBeCloseTo((2 * H - 600) / H, 2);
    expect(life.peakHourUsd).toBe(4_500);
    expect(life.totalVolumeUsd).toBe(4_810);
  });

  it("is censored at the end of its last active hour while not yet dead", () => {
    const now = T0 + 30 * H;
    const life = lifeFromCandles("m", 0, launch, [{ t: T0 + 20 * H, volumeUsd: 900 }], now, 1);
    expect(life.dead).toBe(false);
    expect(life.lifespanHours).toBeCloseTo((T0 + 21 * H - launch) / H, 2);
  });

  it("doesn't credit a quiet token with trading up to its age", () => {
    // Traded only in its first hour, measured 20 hours later: not dead yet, but only 1 hour of trading counts.
    const life = lifeFromCandles("m", 0, launch, [{ t: T0, volumeUsd: 900 }], T0 + 20 * H, 1);
    expect(life.dead).toBe(false);
    expect(life.lifespanHours).toBeCloseTo((H - 600) / H, 2);
  });

  it("caps a token trading this hour at the present", () => {
    const now = T0 + 5 * H + 600;
    const life = lifeFromCandles("m", 0, launch, [{ t: T0 + 5 * H, volumeUsd: 900 }], now, 1);
    expect(life.lifespanHours).toBeCloseTo((now - launch) / H, 2);
  });

  it("is a zero-hour death when it never had an active hour", () => {
    const life = lifeFromCandles("m", 0, launch, [{ t: T0, volumeUsd: 40 }], T0 + 2 * 24 * H, 1);
    expect(life).toMatchObject({ dead: true, lifespanHours: 0 });
  });

  it("is not yet dead within a day of launch even with no trades", () => {
    expect(lifeFromCandles("m", 0, launch, [], launch + 3 * H, 0).dead).toBe(false);
  });
});

describe("kaplanMeier", () => {
  it("matches the textbook estimate with censoring", () => {
    // deaths at 1, 2; censored at 2 and 4; death at 3
    const curve = kaplanMeier([
      { hours: 1, dead: true, weight: 1 },
      { hours: 2, dead: true, weight: 1 },
      { hours: 2, dead: false, weight: 1 },
      { hours: 3, dead: true, weight: 1 },
      { hours: 4, dead: false, weight: 1 },
    ]);
    expect(curve.map((p) => p.hours)).toEqual([0, 1, 2, 3]);
    expect(curve[1].survival).toBeCloseTo(4 / 5);
    expect(curve[2].survival).toBeCloseTo((4 / 5) * (3 / 4));
    expect(curve[3].survival).toBeCloseTo((4 / 5) * (3 / 4) * (1 / 2));
    expect(medianHours(curve)).toBe(3);
    expect(survivalAt(curve, 2.5)).toBeCloseTo(0.6);
  });

  it("weights tokens by the launches they stand for", () => {
    const curve = kaplanMeier([
      { hours: 1, dead: true, weight: 9 },
      { hours: 5, dead: false, weight: 1 },
    ]);
    expect(survivalAt(curve, 2)).toBeCloseTo(0.1);
  });

  it("has no median when most are still alive", () => {
    expect(medianHours(kaplanMeier([{ hours: 1, dead: false, weight: 1 }]))).toBeNull();
  });
});

describe("summarizeLifespans", () => {
  it("weights each hour by launches per sampled token", () => {
    const cohort: LifespanCohort = {
      launchpad: "pump-fun",
      launchDate: "2026-12-03",
      hours: [
        { hour: 0, total: 900, sampled: 1 },
        { hour: 1, total: 100, sampled: 1 },
      ],
      tokens: [
        { mint: "a", hour: 0, launchAt: 0, lifespanHours: 0, dead: true, peakHourUsd: 0, peakAt: null, totalVolumeUsd: 0, pools: 1, checkedAt: 0 },
        { mint: "b", hour: 1, launchAt: 0, lifespanHours: 30, dead: false, peakHourUsd: 0, peakAt: null, totalVolumeUsd: 0, pools: 1, checkedAt: 0 },
      ],
      measuredAt: "",
    };
    const s = summarizeLifespans("pump-fun", [cohort])!;
    expect(s.population).toBe(1000);
    expect(s.neverActive).toBeCloseTo(0.9);
    expect(s.at.h1).toBeCloseTo(0.1);
    expect(s.medianHours).toBe(0);
    expect(s.sampled).toBe(2);
  });

  it("returns null with no tokens", () => {
    expect(summarizeLifespans("x", [])).toBeNull();
  });
});

describe("measureLifespans", () => {
  const now = T0 + 6 * 24 * H;

  // `dex` is the top pool's DEX: "pumpswap" models a graduate whose launch pool isn't among its top pools.
  const client = (log: string[], dex = "pump-fun") => ({
    async get(path: string) {
      log.push(path);
      if (path.startsWith("/onchain/networks/solana/tokens/multi/")) {
        const mints = path.split("/").pop()!.split(",");
        return {
          data: mints.map((m) => ({ attributes: { address: m }, relationships: { top_pools: { data: [{ id: `p_${m}` }] } } })),
          included: mints.map((m) => ({
            id: `p_${m}`,
            attributes: { address: `pool_${m}`, pool_created_at: dex === "pump-fun" ? "2026-12-03T00:10:00Z" : "2026-12-03T05:00:00Z" },
            relationships: { dex: { data: { id: dex } } },
          })),
        };
      }
      if (path.endsWith("/pools")) {
        return {
          data: [
            { id: "curve", attributes: { address: "curve", pool_created_at: "2026-12-02T23:50:00Z" }, relationships: { dex: { data: { id: "pump-fun" } } } },
          ],
        };
      }
      // Every pool trades $1,000 in its first two hours, then nothing.
      return { data: { attributes: { ohlcv_list: [[T0, 0, 0, 0, 0, 1_000], [T0 + H, 0, 0, 0, 0, 1_000]] } } };
    },
  });

  it("samples each hour, merges pools and weights by the hour's launches", async () => {
    const log: string[] = [];
    const c = await measureLifespans({
      client: client(log),
      launchpad: "pump-fun",
      launchDate: "2026-12-03",
      hours: [{ hour: 0, total: 500, mints: ["a", "b", "c"] }],
      now,
      perHour: 2,
    });
    expect(c.hours).toEqual([{ hour: 0, total: 500, sampled: 2 }]);
    expect(c.tokens.map((t) => t.mint)).toEqual(["a", "b"]);
    expect(c.tokens[0]).toMatchObject({ dead: true, pools: 1, launchAt: T0 + 600 });
    expect(c.tokens[0].lifespanHours).toBeCloseTo((2 * H - 600) / H, 2);
    expect(log.filter((p) => p.includes("/ohlcv/hour"))).toHaveLength(2);
    expect(c.method).toBe(LIFESPAN_METHOD);
  });

  it("takes a graduate's launch time from its launch pool, even outside the saved hour", async () => {
    const log: string[] = [];
    const c = await measureLifespans({
      client: client(log, "pumpswap"),
      launchpad: "pump-fun",
      launchDate: "2026-12-03",
      hours: [{ hour: 0, total: 1, mints: ["g"] }],
      now,
    });
    expect(log).toContain("/onchain/networks/solana/tokens/g/pools");
    expect(c.tokens[0].launchAt).toBe(T0 - 600);
  });

  it("keeps dead tokens from method 2 and re-checks only live ones", async () => {
    const log: string[] = [];
    const v2: LifespanCohort = {
      launchpad: "pump-fun",
      launchDate: "2026-12-03",
      hours: [{ hour: 0, total: 2, sampled: 2 }],
      tokens: [
        { mint: "a", hour: 0, launchAt: T0, lifespanHours: 1, dead: true, peakHourUsd: 1, peakAt: T0, totalVolumeUsd: 1, pools: 1, checkedAt: 0 },
        { mint: "b", hour: 0, launchAt: T0, lifespanHours: 9, dead: false, peakHourUsd: 1, peakAt: T0, totalVolumeUsd: 1, pools: 1, checkedAt: 0 },
      ],
      measuredAt: "",
      method: 2,
    };
    const c = await measureLifespans({ client: client(log), launchpad: "pump-fun", launchDate: "2026-12-03", hours: [], previous: v2, now });
    expect(log.filter((p) => p.includes("tokens/multi"))).toEqual(["/onchain/networks/solana/tokens/multi/b"]);
    expect(c.tokens.find((t) => t.mint === "a")!.lifespanHours).toBe(1);
    expect(c.method).toBe(LIFESPAN_METHOD);
  });

  it("measures everything again when saved before real launch times (method 1)", async () => {
    const log: string[] = [];
    const old: LifespanCohort = {
      launchpad: "pump-fun",
      launchDate: "2026-12-03",
      hours: [{ hour: 0, total: 1, sampled: 1 }],
      tokens: [{ mint: "a", hour: 0, launchAt: T0, lifespanHours: 1, dead: true, peakHourUsd: 1, peakAt: T0, totalVolumeUsd: 1, pools: 1, checkedAt: 0 }],
      measuredAt: "",
    };
    await measureLifespans({ client: client(log), launchpad: "pump-fun", launchDate: "2026-12-03", hours: [], previous: old, now });
    expect(log).toContain("/onchain/networks/solana/tokens/multi/a");
  });

  it("keeps dead tokens from a previous run and re-checks only the rest", async () => {
    const log: string[] = [];
    const previous: LifespanCohort = {
      launchpad: "pump-fun",
      launchDate: "2026-12-03",
      hours: [{ hour: 0, total: 500, sampled: 2 }],
      tokens: [
        { mint: "a", hour: 0, launchAt: T0, lifespanHours: 1, dead: true, peakHourUsd: 1, peakAt: T0, totalVolumeUsd: 1, pools: 1, checkedAt: 0 },
        { mint: "b", hour: 0, launchAt: T0, lifespanHours: 9, dead: false, peakHourUsd: 1, peakAt: T0, totalVolumeUsd: 1, pools: 1, checkedAt: 0 },
      ],
      measuredAt: "",
      method: LIFESPAN_METHOD,
    };
    const c = await measureLifespans({ client: client(log), launchpad: "pump-fun", launchDate: "2026-12-03", hours: [], previous, now });
    expect(log.filter((p) => p.includes("tokens/multi"))).toEqual(["/onchain/networks/solana/tokens/multi/b"]);
    expect(c.tokens.find((t) => t.mint === "a")!.lifespanHours).toBe(1);
    expect(c.tokens.find((t) => t.mint === "b")!.dead).toBe(true);
  });
});
