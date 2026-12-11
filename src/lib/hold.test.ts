import { describe, expect, it } from "vitest";
import { buildHoldCurve, holdOdds, holdTable, oneIn, tokensAtLeast } from "./hold";
import type { LifespanCohort, TokenLife } from "./lifespan";

const life = (mint: string, hour: number, lifespanHours: number, dead: boolean): TokenLife => ({
  mint,
  hour,
  launchAt: 0,
  lifespanHours,
  dead,
  peakHourUsd: 0,
  peakAt: null,
  totalVolumeUsd: 0,
  pools: 1,
  checkedAt: 0,
});

// Ten tokens from one equally weighted hour: lifespans 1..10 hours, all dead,
// plus one still trading at 100 hours so the data reaches far enough.
const cohort: LifespanCohort = {
  launchpad: "pump-fun",
  launchDate: "2026-12-03",
  hours: [{ hour: 0, total: 1100, sampled: 11 }],
  tokens: [...Array.from({ length: 10 }, (_, i) => life(`m${i}`, 0, i + 1, true)), life("x", 0, 100, false)],
  measuredAt: "2026-12-09T00:00:00Z",
};

describe("buildHoldCurve", () => {
  it("keeps how many sampled tokens lasted at least each step", () => {
    const c = buildHoldCurve("pump-fun", [cohort])!;
    expect(c.sampled).toBe(11);
    expect(c.followedHours).toBe(100);
    expect(tokensAtLeast(c, 0)).toBe(11);
    expect(tokensAtLeast(c, 5)).toBe(7);
    // Between steps it rounds down to the next step.
    expect(tokensAtLeast(c, 5.5)).toBe(6);
    expect(tokensAtLeast(c, 101)).toBe(0);
  });

  it("returns null with no tokens", () => {
    expect(buildHoldCurve("pump-fun", [])).toBeNull();
  });
});

describe("holdOdds", () => {
  const c = buildHoldCurve("pump-fun", [cohort])!;

  it("conditions on how long the token has traded", () => {
    // Traded 5h, 5h old: of the 7 that lasted 5h+ (6 dead after, 1 alive), 1 is trading at 29h.
    const o = holdOdds(c, { ageHours: 5, livedHours: 5 });
    expect(o.status).toBe("thin");
    expect(o.basedOn).toBe(7);
    expect(o.probability).toBeCloseTo(1 / 6, 5);
    expect(o.quietHours).toBe(0);
  });

  it("counts quiet hours against the token", () => {
    const o = holdOdds(c, { ageHours: 8, livedHours: 5 });
    expect(o.quietHours).toBe(3);
    expect(o.basedOn).toBe(7);
  });

  it("compares a token that never traded $100 an hour with every launch", () => {
    const o = holdOdds(c, { ageHours: 2, livedHours: 0 });
    expect(o.basedOn).toBe(11);
    expect(o.probability).toBeCloseTo(1 / 11, 5);
  });

  it("says nothing beyond the longest follow-up", () => {
    expect(holdOdds(c, { ageHours: 90, livedHours: 90 }).status).toBe("beyond-data");
  });

  it("has no answer without a curve", () => {
    expect(holdOdds(null, { ageHours: 3, livedHours: 3 })).toMatchObject({ status: "no-data", probability: null });
  });

  it("is ok once enough tokens are behind it", () => {
    const big: LifespanCohort = {
      ...cohort,
      tokens: Array.from({ length: 40 }, (_, i) => life(`b${i}`, 0, i < 20 ? 2 : 200, i < 20)),
      hours: [{ hour: 0, total: 4000, sampled: 40 }],
    };
    const o = holdOdds(buildHoldCurve("pump-fun", [big])!, { ageHours: 1, livedHours: 1 });
    expect(o.status).toBe("ok");
    expect(o.basedOn).toBe(40);
    expect(o.probability).toBeCloseTo(0.5, 5);
  });
});

describe("oneIn", () => {
  it("reads small shares as 1 in N", () => {
    expect(oneIn(0.25)).toBe("about 1 in 4");
    expect(oneIn(0.62)).toBe("62%");
    expect(oneIn(0)).toBe("none");
  });
});

describe("holdTable", () => {
  it("drops launchpads with no solid answer and keeps the order given", () => {
    const solid: LifespanCohort = {
      ...cohort,
      launchpad: "raydium-launchlab",
      tokens: Array.from({ length: 40 }, (_, i) => life(`r${i}`, 0, i < 20 ? 2 : 200, i < 20)),
      hours: [{ hour: 0, total: 4000, sampled: 40 }],
    };
    const curves = {
      "pump-fun": buildHoldCurve("pump-fun", [cohort])!,
      "raydium-launchlab": buildHoldCurve("raydium-launchlab", [solid])!,
    };
    const rows = holdTable(curves, ["pump-fun", "raydium-launchlab", "bags-fm"], [1, 24]);
    expect(rows.map((r) => r.launchpad)).toEqual(["raydium-launchlab"]);
    expect(rows[0].cells[0].odds.probability).toBeCloseTo(0.5, 5);
  });
});
