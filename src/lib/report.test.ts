import { describe, expect, it } from "vitest";
import { buildReport, type ReportInput } from "./report";
import type { BoardCohort } from "./board";

const cohort = (launchpad: string, launchDate: string, ageDays: number, rate: number, population: number, graduation = 0.02) =>
  ({
    launchpad,
    launchDate,
    ageDays,
    source: "registry",
    collectedAt: "2026-12-08T00:15:00.000Z",
    survival: { alive: 0, total: 1000, rate, low: rate * 0.9, high: rate * 1.1 },
    weighted: { alive: 0, total: 1000, population, rate, low: rate * 0.9, high: rate * 1.1 },
    graduation: { count: 0, rate: graduation },
  }) as BoardCohort & { graduation: { count: number; rate: number | null } };

const hours = (peak: number, quiet: number) =>
  Array.from({ length: 24 }, (_, hour) => ({ hour, total: hour === 3 ? peak : quiet, mints: [] }));

const input: ReportInput = {
  cohorts: [
    cohort("pump-fun", "2026-12-07", 1, 0.173, 35855),
    cohort("pump-fun", "2026-12-06", 2, 0.02, 39000),
    cohort("pump-fun", "2026-12-03", 5, 0.001, 39157),
    cohort("raydium-launchlab", "2026-12-07", 1, 0.442, 242),
    cohort("raydium-launchlab", "2026-12-06", 2, 0.01, 300),
    cohort("meteora-dbc", "2026-12-07", 1, 0.046, 1643),
    cohort("meteora-dbc", "2026-12-06", 2, 0.003, 2131),
  ],
  hours: {
    "pump-fun": hours(1500, 1400),
    "meteora-dbc": hours(400, 50),
  },
  alignedHours: { "pump-fun": true, "meteora-dbc": true },
  siteUrl: "https://example.test",
};

describe("buildReport", () => {
  const built = buildReport(input);
  if (!built) throw new Error("expected a report");
  const r = built;

  it("dates the report by yesterday's launch day", () => {
    expect(r.launchDate).toBe("2026-12-07");
  });

  it("leads with the biggest launchpad's day-1 death rate", () => {
    expect(r.headline).toBe("83% of Pump.fun tokens launched on 7 Dec had no real market a day later.");
  });

  it("compares launch counts with the day before", () => {
    expect(r.facts).toContain("Pump.fun launched 35,855 tokens on 7 Dec, 8% fewer than the day before.");
  });

  it("names the best and worst day-1 survival among ranked launchpads", () => {
    expect(r.facts).toContain("Best day-1 survival: Raydium LaunchLab, 44%. Worst: Meteora DBC, 4.6%.");
  });

  it("flags a launch burst only when one hour dwarfs the rest", () => {
    expect(r.facts).toContain("Biggest burst: Meteora DBC launched 400 tokens between 03:00 and 04:00 UTC, 8 times a normal hour.");
    expect(r.facts.join(" ")).not.toContain("Pump.fun launched 1,500 tokens between");
  });

  it("reports the long-run toll from the oldest tracked cohort", () => {
    expect(r.facts).toContain("By day 5, 0.10% of Pump.fun's 3 Dec launches are still alive.");
  });

  it("builds a thread of posts under 280 characters, ending with the link and attribution", () => {
    expect(r.thread.length).toBeGreaterThanOrEqual(3);
    for (const post of r.thread) expect(post.length).toBeLessThanOrEqual(280);
    expect(r.thread[0]).toContain(r.headline);
    expect(r.thread.at(-1)).toContain("https://example.test");
    expect(r.thread.at(-1)).toContain("CoinGecko");
  });

  it("renders markdown with the headline and every fact", () => {
    expect(r.markdown.startsWith("# ")).toBe(true);
    for (const f of r.facts) expect(r.markdown).toContain(f);
  });

  it("uses no em or en dashes", () => {
    expect(JSON.stringify(r)).not.toMatch(/[–—]/);
  });

  it("only ranks launchpads whose day-1 cohort is big enough", () => {
    const small = buildReport({
      ...input,
      cohorts: [
        ...input.cohorts,
        cohort("letsbonk-fun", "2026-12-07", 1, 0.61, 33),
        cohort("letsbonk-fun", "2026-12-06", 2, 0.05, 1017),
        cohort("letsbonk-fun", "2026-12-05", 3, 0.01, 113),
      ],
    });
    expect(small?.facts.join(" ")).not.toContain("letsbonk");
  });

  it("gives a burst no clock time when the day's hours may have drifted", () => {
    const drifted = buildReport({ ...input, alignedHours: {} })!;
    expect(drifted.facts).toContain("Biggest burst: Meteora DBC launched 400 tokens in a single hour, 8 times a normal hour.");
  });

  it("ignores a 'burst' with too few launches to matter", () => {
    const tiny = buildReport({ ...input, hours: { "letsbonk-fun": hours(11, 1) } });
    expect(tiny?.facts.join(" ")).not.toContain("Biggest burst");
  });

  it("returns null without a day-1 cohort", () => {
    expect(buildReport({ ...input, cohorts: input.cohorts.filter((c) => c.ageDays !== 1) })).toBeNull();
  });
});

describe("buildReport with lifespans", () => {
  const life = (launchpad: string, h24: number) => ({
    launchpad,
    launchDates: ["2026-12-06"],
    sampled: 150,
    population: 30_000,
    dead: 140,
    medianHours: 1,
    at: { h1: 0.4, h6: 0.2, h24, h72: 0.01 },
    neverActive: 0.3,
    curve: [],
  });

  it("leads with the share that stops trading within 24 hours", () => {
    const r = buildReport({ ...input, lifespans: [life("pump-fun", 0.03), life("raydium-launchlab", 0.2)] })!;
    expect(r.headline).toBe("97% of Pump.fun launches stop trading within 24 hours.");
    expect(r.facts).toContain("Still trading 24 hours after launch: Raydium LaunchLab 20%, Pump.fun 3.0%.");
  });

  it("ignores lifespans with too small a sample", () => {
    const r = buildReport({ ...input, lifespans: [{ ...life("pump-fun", 0.03), sampled: 5 }] })!;
    expect(r.headline).toBe("83% of Pump.fun tokens launched on 7 Dec had no real market a day later.");
  });
});
