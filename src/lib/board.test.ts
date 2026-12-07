import { describe, expect, it } from "vitest";
import { buildBoard, MIN_POPULATION, type BoardCohort } from "./board";

const c = (over: Partial<BoardCohort>): BoardCohort => ({
  launchpad: "pump-fun",
  launchDate: "2026-12-06",
  ageDays: 1,
  source: "registry",
  collectedAt: "2026-12-07T12:00:00.000Z",
  survival: { alive: 10, total: 100, rate: 0.1, low: 0.05, high: 0.17 },
  ...over,
});

describe("buildBoard", () => {
  it("prefers the hour-weighted rate when a cohort has one", () => {
    const b = buildBoard([
      c({ weighted: { alive: 10, total: 100, population: 5000, rate: 0.02, low: 0.01, high: 0.03 } }),
    ]);
    expect(b.rows[0].points[0]).toMatchObject({ ageDays: 1, rate: 0.02, low: 0.01, high: 0.03, sampled: 100, population: 5000 });
  });

  it("falls back to the plain rate and uses the sample as the population", () => {
    const b = buildBoard([c({ survival: { alive: 300, total: 1000, rate: 0.3, low: 0.27, high: 0.33 } })]);
    expect(b.rows[0].points[0]).toMatchObject({ rate: 0.3, sampled: 1000, population: 1000 });
  });

  it("orders points by age and keeps the newest cohort when two share an age", () => {
    const b = buildBoard([
      c({ ageDays: 3, launchDate: "2026-12-04" }),
      c({ ageDays: 1, launchDate: "2026-12-05", collectedAt: "2026-12-06T12:00:00.000Z", survival: { alive: 1, total: 1000, rate: 0.001, low: 0, high: 0.01 } }),
      c({ ageDays: 1, launchDate: "2026-12-06", collectedAt: "2026-12-07T12:00:00.000Z", survival: { alive: 200, total: 1000, rate: 0.2, low: 0.18, high: 0.22 } }),
    ]);
    const pts = b.rows[0].points;
    expect(pts.map((p) => p.ageDays)).toEqual([1, 3]);
    expect(pts[0].rate).toBe(0.2);
  });

  it("adds chain cohorts as their own points", () => {
    const b = buildBoard([c({ ageDays: 1 }), c({ ageDays: 30, source: "chain", launchDate: "2026-11-07" })]);
    expect(b.rows[0].points.map((p) => [p.ageDays, p.source])).toEqual([
      [1, "registry"],
      [30, "chain"],
    ]);
  });

  it("moves launchpads with too few launches to the small-sample list", () => {
    const b = buildBoard([
      c({ launchpad: "pump-fun", survival: { alive: 10, total: 1000, rate: 0.01, low: 0, high: 0.02 } }),
      c({ launchpad: "moonit", survival: { alive: 0, total: MIN_POPULATION - 1, rate: 0, low: 0, high: 0.5 } }),
      c({ launchpad: "heaven", survival: { alive: 0, total: 0, rate: null, low: null, high: null } }),
    ]);
    expect(b.rows.map((r) => r.launchpad)).toEqual(["pump-fun"]);
    expect(b.smallSample.map((s) => s.launchpad)).toEqual(["moonit"]);
    expect(b.noLaunches.map((s) => s.launchpad)).toEqual(["heaven"]);
  });

  it("judges sample size by a launchpad's typical day, so one burst day doesn't qualify it", () => {
    const day = (ageDays: number, total: number) =>
      c({ launchpad: "letsbonk-fun", ageDays, launchDate: `2026-12-0${7 - ageDays}`, survival: { alive: 1, total, rate: 1 / total, low: 0, high: 0.1 } });
    const b = buildBoard([day(1, 33), day(2, 53), day(3, 93), day(4, 108), day(5, 471)]);
    expect(b.rows).toEqual([]);
    expect(b.smallSample).toEqual([{ launchpad: "letsbonk-fun", name: "letsbonk.fun", population: 93 }]);
  });

  it("says whether the headline is hour-weighted", () => {
    const plain = buildBoard([c({})]);
    expect(plain.headline?.weighted).toBe(false);
    const weighted = buildBoard([c({ weighted: { alive: 1, total: 100, population: 30000, rate: 0.1, low: 0.05, high: 0.15 } })]);
    expect(weighted.headline?.weighted).toBe(true);
  });

  it("sorts rows by day-1 survival, best first, and names them", () => {
    const b = buildBoard([
      c({ launchpad: "pump-fun", survival: { alive: 134, total: 1000, rate: 0.134, low: 0.11, high: 0.15 } }),
      c({ launchpad: "raydium-launchlab", survival: { alive: 375, total: 1000, rate: 0.375, low: 0.34, high: 0.4 } }),
    ]);
    expect(b.rows.map((r) => r.name)).toEqual(["Raydium LaunchLab", "Pump.fun"]);
  });

  it("picks the headline: the largest launchpad's day-1 death rate", () => {
    const b = buildBoard([
      c({ launchpad: "pump-fun", weighted: { alive: 1, total: 100, population: 30000, rate: 0.134, low: 0.1, high: 0.15 } }),
      c({ launchpad: "raydium-launchlab", weighted: { alive: 1, total: 100, population: 400, rate: 0.375, low: 0.3, high: 0.4 } }),
    ]);
    expect(b.headline).toMatchObject({ launchpad: "pump-fun", name: "Pump.fun", ageDays: 1, deadShare: 1 - 0.134 });
  });

  it("reports the newest collection time", () => {
    const b = buildBoard([c({ collectedAt: "2026-12-07T10:00:00.000Z" }), c({ ageDays: 2, collectedAt: "2026-12-07T12:30:00.000Z" })]);
    expect(b.updatedAt).toBe("2026-12-07T12:30:00.000Z");
  });

  it("handles no data", () => {
    expect(buildBoard([])).toEqual({ rows: [], smallSample: [], noLaunches: [], headline: null, updatedAt: null });
  });
});
