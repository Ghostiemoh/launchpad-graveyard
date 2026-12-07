/** Cohort ages, in days since launch, that the dashboard reports. */
export const COHORT_AGES = [1, 7, 30] as const;

export interface AgeWindow {
  /** Minimum pool age in hours (megafilter `pool_created_hour_min`). */
  hourMin: number;
  /** Maximum pool age in hours (megafilter `pool_created_hour_max`). */
  hourMax: number;
}

/**
 * Splits the pools launched `ageDays` days ago into 24 one-hour age windows,
 * so sampling spreads across the whole launch day instead of its newest hour.
 */
export function cohortWindows(ageDays: number): AgeWindow[] {
  if (!Number.isInteger(ageDays) || ageDays < 0) {
    throw new Error(`ageDays must be a non-negative integer, got ${ageDays}`);
  }
  const start = ageDays * 24;
  return Array.from({ length: 24 }, (_, i) => ({ hourMin: start + i, hourMax: start + i + 1 }));
}
