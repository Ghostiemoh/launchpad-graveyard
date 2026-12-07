import { describe, expect, it } from "vitest";
import { cohortWindows, COHORT_AGES } from "./cohort";

describe("cohortWindows", () => {
  it("splits a day-0 cohort into 24 one-hour age windows", () => {
    const w = cohortWindows(0);
    expect(w).toHaveLength(24);
    expect(w[0]).toEqual({ hourMin: 0, hourMax: 1 });
    expect(w[23]).toEqual({ hourMin: 23, hourMax: 24 });
  });

  it("offsets a day-7 cohort to pools aged 168 to 192 hours", () => {
    const w = cohortWindows(7);
    expect(w[0]).toEqual({ hourMin: 168, hourMax: 169 });
    expect(w[23]).toEqual({ hourMin: 191, hourMax: 192 });
  });

  it("produces windows that touch without gaps", () => {
    const w = cohortWindows(30);
    for (let i = 1; i < w.length; i++) {
      expect(w[i].hourMin).toBe(w[i - 1].hourMax);
    }
  });

  it("rejects negative or fractional ages", () => {
    expect(() => cohortWindows(-1)).toThrow();
    expect(() => cohortWindows(1.5)).toThrow();
  });

  it("tracks the 1, 7 and 30 day cohorts", () => {
    expect(COHORT_AGES).toEqual([1, 7, 30]);
  });
});
