import { describe, expect, it } from "vitest";
import { cohortAgeDays, launchDatesToRegister, utcDayWindows, MAX_REGISTER_AGE_HOURS } from "./registry";

const at = (d: number, h: number, m = 0) => Date.UTC(2026, 11, d, h, m) / 1000;

describe("launchDatesToRegister", () => {
  it("returns finished UTC days whose oldest pools are still fully listed", () => {
    // 11:00 on 7 Dec: 1 Dec started 155h ago (past the 150h safety limit), 6 Dec has ended.
    expect(launchDatesToRegister(at(7, 11))).toEqual([
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
    ]);
  });

  it("never includes today, which has not finished", () => {
    expect(launchDatesToRegister(at(7, 23, 59))).not.toContain("2026-12-07");
  });

  it("keeps a safety margin under the ~160h megafilter cutoff", () => {
    expect(MAX_REGISTER_AGE_HOURS).toBeLessThanOrEqual(150);
  });
});

describe("utcDayWindows", () => {
  it("maps each UTC hour of the launch day to a one-hour age window", () => {
    const w = utcDayWindows("2026-12-06", at(7, 11));
    expect(w).toHaveLength(24);
    // 00:00-01:00 on 6 Dec is 34-35 hours old at 11:00 on 7 Dec
    expect(w[0]).toEqual({ hourMin: 34, hourMax: 35 });
    // 23:00-24:00 on 6 Dec is 11-12 hours old
    expect(w[23]).toEqual({ hourMin: 11, hourMax: 12 });
  });

  it("produces 24 distinct, touching windows when the run is mid-hour", () => {
    const w = utcDayWindows("2026-12-05", at(7, 11, 40));
    expect(new Set(w.map((x) => x.hourMin)).size).toBe(24);
    for (let i = 1; i < w.length; i++) expect(w[i - 1].hourMin).toBe(w[i].hourMax);
  });
});

describe("cohortAgeDays", () => {
  it("counts whole days since the launch day started", () => {
    expect(cohortAgeDays("2026-12-06", at(7, 11))).toBe(1);
    expect(cohortAgeDays("2026-12-01", at(7, 11))).toBe(6);
    expect(cohortAgeDays("2026-11-07", at(7, 11))).toBe(30);
  });
});
