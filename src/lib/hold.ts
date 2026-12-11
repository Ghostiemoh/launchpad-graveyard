/**
 * Hold or exit: for a token that is still trading, the share of tokens from
 * the same launchpad that had traded at least as long and were still trading
 * a day later. A base rate from past launches, not a forecast for one token.
 *
 * Built from the saved lifespan cohorts (hourly pool OHLCV), weighted by each
 * launch hour's true launch count, with the same Kaplan-Meier estimate as the
 * lifespan chart. Each step also keeps how many sampled tokens were behind it,
 * so the page can say how thin an answer is.
 */
import { kaplanMeier, survivalAt, type KmPoint, type LifespanCohort } from "./lifespan";

/** Sampled tokens an answer needs before it is shown without a warning. */
export const MIN_BASED_ON = 20;
export const HORIZON_HOURS = 24;

export interface HoldCurve {
  launchpad: string;
  curve: KmPoint[];
  /** Sampled tokens still trading (lifespan at least this long) at each curve step. */
  atRisk: Array<{ hours: number; tokens: number }>;
  /** Longest any sampled token has been followed, dead or alive. Beyond this the curve says nothing. */
  followedHours: number;
  sampled: number;
}

export function buildHoldCurve(launchpad: string, cohorts: LifespanCohort[]): HoldCurve | null {
  const items: Array<{ hours: number; dead: boolean; weight: number }> = [];
  for (const c of cohorts) {
    const w = new Map(c.hours.map((h) => [h.hour, h.sampled > 0 ? h.total / h.sampled : 0]));
    for (const t of c.tokens) items.push({ hours: t.lifespanHours, dead: t.dead, weight: w.get(t.hour) ?? 0 });
  }
  if (!items.length) return null;
  const curve = kaplanMeier(items);
  const sorted = items.map((i) => i.hours).sort((a, b) => a - b);
  // Tokens with lifespan >= h: everything from the first index at or above h.
  const atLeast = (h: number) => sorted.length - lowerBound(sorted, h);
  return {
    launchpad,
    curve,
    atRisk: curve.map((p) => ({ hours: p.hours, tokens: atLeast(p.hours) })),
    followedHours: sorted[sorted.length - 1],
    sampled: items.length,
  };
}

function lowerBound(xs: number[], v: number): number {
  let lo = 0;
  let hi = xs.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (xs[mid] < v) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** Sampled tokens that traded at least `hours`. Steps are exact at death times; between them this rounds down. */
export function tokensAtLeast(c: HoldCurve, hours: number): number {
  const next = c.atRisk.find((p) => p.hours >= hours);
  return next?.tokens ?? 0;
}

export type HoldStatus = "ok" | "thin" | "beyond-data" | "no-data";

export interface HoldOdds {
  status: HoldStatus;
  /** Share of comparable tokens still trading HORIZON_HOURS after this token's current age. */
  probability: number | null;
  /** Sampled tokens that had traded at least as long as this one. */
  basedOn: number;
  horizonHours: number;
  /** Hours this token has traded so far (launch to the end of its last $100 hour). */
  livedHours: number;
  /** Hours since its last $100 hour. */
  quietHours: number;
}

/**
 * Odds a still-trading token is trading a day from now:
 * S(age + horizon) / S(lived), where lived is how long it has traded so far.
 * Quiet hours since its last active hour lower the odds through the gap
 * between age and lived.
 */
export function holdOdds(
  c: HoldCurve | null | undefined,
  { ageHours, livedHours }: { ageHours: number; livedHours: number },
  horizonHours = HORIZON_HOURS,
): HoldOdds {
  const quietHours = Math.max(0, ageHours - livedHours);
  const base = { horizonHours, livedHours, quietHours };
  if (!c) return { ...base, status: "no-data", probability: null, basedOn: 0 };

  const target = ageHours + horizonHours;
  const basedOn = tokensAtLeast(c, livedHours);
  if (target > c.followedHours) return { ...base, status: "beyond-data", probability: null, basedOn };

  // A token that never had a $100 hour is compared with every launch, not only those that did.
  const from = livedHours > 0 ? survivalAt(c.curve, livedHours) : 1;
  const to = survivalAt(c.curve, target);
  const probability = from > 0 ? Math.min(1, to / from) : 0;
  return { ...base, status: basedOn >= MIN_BASED_ON ? "ok" : "thin", probability, basedOn };
}

/** "about 1 in 4" for share text. */
export function oneIn(p: number): string {
  if (p <= 0) return "none";
  if (p >= 0.5) return `${Math.round(p * 100)}%`;
  return `about 1 in ${Math.round(1 / p)}`;
}

export const TABLE_AGES = [1, 3, 6, 12, 24];

export interface HoldTableRow {
  launchpad: string;
  cells: Array<{ hours: number; odds: HoldOdds }>;
}

/**
 * For each launchpad: of tokens still trading at each age, the share still
 * trading a day later. Launchpads with no answer at any age are left out.
 */
export function holdTable(curves: Record<string, HoldCurve>, order: string[], ages = TABLE_AGES): HoldTableRow[] {
  return order
    .filter((id) => curves[id])
    .map((id) => ({
      launchpad: id,
      cells: ages.map((h) => ({ hours: h, odds: holdOdds(curves[id], { ageHours: h, livedHours: h }) })),
    }))
    .filter((r) => r.cells.some((c) => c.odds.status === "ok"));
}
