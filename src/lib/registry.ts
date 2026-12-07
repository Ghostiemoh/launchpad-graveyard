/**
 * Launch registry: capture each UTC launch day's sample while megafilter
 * still lists every pool (under ~160h), then re-score that fixed list on
 * every later run. The saved list is the cohort's denominator for good.
 */
import type { AgeWindow } from "./cohort";

const HOUR = 3_600;
const DAY = 86_400;

/** Safety margin under the ~160h point where megafilter starts dropping dead pools. */
export const MAX_REGISTER_AGE_HOURS = 150;

const dayStart = (date: string) => Date.parse(`${date}T00:00:00Z`) / 1000;
const isoDate = (sec: number) => new Date(sec * 1000).toISOString().slice(0, 10);

/** Finished UTC days whose first hour is still young enough to be fully listed. `now` in unix seconds. */
export function launchDatesToRegister(now: number): string[] {
  const out: string[] = [];
  const today = Math.floor(now / DAY) * DAY;
  for (let start = today - DAY; now - start <= MAX_REGISTER_AGE_HOURS * HOUR; start -= DAY) {
    out.unshift(isoDate(start));
  }
  return out;
}

/** The 24 one-hour megafilter age windows covering a UTC launch day, as seen at `now`. */
export function utcDayWindows(date: string, now: number): AgeWindow[] {
  const start = dayStart(date);
  return Array.from({ length: 24 }, (_, i) => {
    const hourEnd = start + (i + 1) * HOUR;
    const hourMin = Math.floor((now - hourEnd) / HOUR);
    return { hourMin, hourMax: hourMin + 1 };
  });
}

/** Whole days since the launch day started. */
export function cohortAgeDays(date: string, now: number): number {
  return Math.floor((now - dayStart(date)) / DAY);
}
