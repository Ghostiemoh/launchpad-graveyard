import { describe, expect, it } from "vitest";
import { followupLine, measureTransitions, parseFollowups, type FollowupLine } from "./followups";
import { DEFAULT_RULE, type TokenSnapshot } from "./survival";

const tok = (address: string, alive: boolean): TokenSnapshot => ({
  address,
  totalReserveUsd: alive ? 5000 : 0,
  volume24hUsd: alive ? 2000 : 0,
  trades24h: alive ? 50 : 0,
  graduated: false,
});

describe("followupLine", () => {
  it("records which tokens are alive at this age", () => {
    const line = followupLine([tok("a", true), tok("b", false), tok("c", true)], DEFAULT_RULE, "2026-12-08T00:15:00.000Z", 2);
    expect(line).toEqual({ at: "2026-12-08T00:15:00.000Z", ageDays: 2, total: 3, alive: ["a", "c"] });
  });
});

describe("parseFollowups", () => {
  it("reads JSON lines and skips blanks", () => {
    const text = `${JSON.stringify({ at: "x", ageDays: 1, total: 2, alive: ["a"] })}\n\n`;
    expect(parseFollowups(text)).toEqual([{ at: "x", ageDays: 1, total: 2, alive: ["a"] }]);
  });
});

const line = (ageDays: number, alive: string[], at = `2026-12-0${ageDays}T00:15:00.000Z`): FollowupLine => ({
  at,
  ageDays,
  total: 10,
  alive,
});

describe("measureTransitions", () => {
  it("measures how many of the same tokens alive at one age are alive later", () => {
    const t = measureTransitions([
      { launchpad: "pump-fun", lines: [line(1, ["a", "b", "c", "d"]), line(2, ["a", "b"]), line(4, ["a"])] },
      { launchpad: "pump-fun", lines: [line(1, ["x", "y"]), line(2, ["x", "y"])] },
    ]);
    const get = (from: number, to: number) => t.find((r) => r.launchpad === "pump-fun" && r.from === from && r.to === to);
    // day 1 -> 2: cohort A 2 of 4, cohort B 2 of 2 => 4 of 6
    expect(get(1, 2)).toMatchObject({ aliveAtFrom: 6, stillAlive: 4, cohorts: 2 });
    expect(get(1, 2)!.rate).toBeCloseTo(4 / 6, 10);
    expect(get(2, 4)).toMatchObject({ aliveAtFrom: 2, stillAlive: 1, cohorts: 1 });
    expect(get(1, 4)).toMatchObject({ aliveAtFrom: 4, stillAlive: 1 });
  });

  it("uses the latest record when one age was recorded twice", () => {
    const t = measureTransitions([
      {
        launchpad: "bags-fm",
        lines: [line(1, ["a", "b"], "2026-12-01T00:15:00.000Z"), line(1, ["a"], "2026-12-01T12:15:00.000Z"), line(3, ["a"])],
      },
    ]);
    expect(t.find((r) => r.from === 1 && r.to === 3)).toMatchObject({ aliveAtFrom: 1, stillAlive: 1, rate: 1 });
  });

  it("adds a 95% interval", () => {
    const t = measureTransitions([{ launchpad: "pump-fun", lines: [line(1, ["a", "b", "c", "d"]), line(2, ["a"])] }]);
    const r = t[0];
    expect(r.low).toBeGreaterThanOrEqual(0);
    expect(r.high).toBeLessThanOrEqual(1);
    expect(r.low).toBeLessThan(r.rate);
    expect(r.high).toBeGreaterThan(r.rate);
  });

  it("returns nothing for a single record", () => {
    expect(measureTransitions([{ launchpad: "pump-fun", lines: [line(1, ["a"])] }])).toEqual([]);
  });
});
