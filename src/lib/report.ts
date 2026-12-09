/**
 * Daily report: a short data note and a ready-to-post thread, built only from
 * the collected numbers. Every sentence is a template over real values.
 */
import { buildBoard, MIN_POPULATION, type BoardCohort } from "./board";
import { int, pct, shortDate } from "./format";
import { LAUNCHPADS } from "./launchpads";
import type { LifespanSummary } from "./lifespan";
import type { HourStratum } from "./strata";

export interface ReportInput {
  cohorts: Array<BoardCohort & { graduation?: { count: number; rate: number | null } }>;
  /** Hour strata of the newest launch day, per launchpad (from the registry). */
  hours: Record<string, HourStratum[]>;
  /** Launchpads whose registry hours are true UTC hours. Others drifted (see collect.ts), so bursts get no clock time. */
  alignedHours?: Record<string, boolean>;
  /** Lifespan summaries (data/lifespans.json). When present, the headline uses the 24-hour figure. */
  lifespans?: LifespanSummary[];
  siteUrl: string;
}

export interface Report {
  launchDate: string;
  headline: string;
  facts: string[];
  thread: string[];
  markdown: string;
}

const BURST_RATIO = 3;
/** Lifespan summaries need this many sampled tokens to lead the report. */
const MIN_LIFESPAN_SAMPLE = 150;
/** A burst also needs real volume: a 22x jump from half a launch an hour means nothing. */
const BURST_MIN = 50;
const nameOf = (id: string) => LAUNCHPADS.find((l) => l.id === id)?.name ?? id;
const population = (c: BoardCohort) => c.weighted?.population ?? c.survival.total;
const rate = (c: BoardCohort) => (c.weighted ?? c.survival).rate;

function dayBefore(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

const hh = (h: number) => `${String(h).padStart(2, "0")}:00`;

export function buildReport({ cohorts, hours, siteUrl, lifespans = [], alignedHours = {} }: ReportInput): Report | null {
  const registry = cohorts.filter((c) => c.source === "registry");
  const day1 = registry.filter((c) => c.ageDays === 1);
  if (day1.length === 0) return null;
  const launchDate = day1.map((c) => c.launchDate).sort().at(-1)!;
  const when = shortDate(launchDate);

  const board = buildBoard(cohorts);
  // Rank only launchpads whose own day-1 cohort is big enough to trust.
  const ranked = board.rows
    .map((r) => ({ r, p: r.points.find((p) => p.ageDays === 1 && p.launchDate === launchDate) }))
    .filter((x): x is { r: (typeof board.rows)[number]; p: NonNullable<typeof x.p> } => x.p !== undefined)
    .filter((x) => x.p.population >= MIN_POPULATION);
  if (ranked.length === 0) return null;

  const lead = [...ranked].sort((a, b) => b.p.population - a.p.population)[0];
  const leadName = lead.r.name;
  // The 24-hour lifespan figure is measured at a fixed age; the day-1 rate drifts with the hour the collector runs.
  const lives = lifespans.filter((l) => l.sampled >= MIN_LIFESPAN_SAMPLE);
  const leadLife = lives.find((l) => l.launchpad === lead.r.launchpad);
  const headline = leadLife
    ? `${pct(1 - leadLife.at.h24)} of ${leadName} launches stop trading within 24 hours.`
    : `${pct(1 - lead.p.rate)} of ${leadName} tokens launched on ${when} had no real market a day later.`;

  const facts: string[] = [];

  // Launch volume vs the day before.
  const today = registry.find((c) => c.launchpad === lead.r.launchpad && c.launchDate === launchDate);
  const prev = registry.find((c) => c.launchpad === lead.r.launchpad && c.launchDate === dayBefore(launchDate));
  if (today) {
    const n = population(today);
    if (prev && population(prev) > 0) {
      const change = n / population(prev) - 1;
      const size = Math.round(Math.abs(change) * 100);
      const trend = size === 0 ? "about the same as the day before" : `${size}% ${change < 0 ? "fewer" : "more"} than the day before`;
      facts.push(`${leadName} launched ${int(n)} tokens on ${when}, ${trend}.`);
    } else {
      facts.push(`${leadName} launched ${int(n)} tokens on ${when}.`);
    }
  }

  // Best and worst: share still trading at 24 hours when lifespans exist, else day-1 survival.
  if (lives.length >= 2) {
    const byLife = [...lives].sort((a, b) => b.at.h24 - a.at.h24);
    facts.push(
      `Still trading 24 hours after launch: ${nameOf(byLife[0].launchpad)} ${pct(byLife[0].at.h24)}, ${nameOf(byLife.at(-1)!.launchpad)} ${pct(byLife.at(-1)!.at.h24)}.`,
    );
  } else if (ranked.length >= 2) {
    const byRate = [...ranked].sort((a, b) => b.p.rate - a.p.rate);
    const best = byRate[0];
    const worst = byRate.at(-1)!;
    facts.push(`Best day-1 survival: ${best.r.name}, ${pct(best.p.rate)}. Worst: ${worst.r.name}, ${pct(worst.p.rate)}.`);
  }

  // Graduation, when known.
  const grad = today && "graduation" in today ? (today as { graduation?: { rate: number | null } }).graduation?.rate : null;
  if (grad !== null && grad !== undefined) {
    facts.push(`${pct(grad)} of ${leadName}'s ${when} launches have already graduated.`);
  }

  // Biggest burst: one hour far above a normal hour.
  const bursts = Object.entries(hours)
    .map(([pad, hs]) => {
      const totals = hs.map((h) => h.total);
      const normal = median(totals);
      const peak = hs.reduce((m, h) => (h.total > m.total ? h : m), hs[0]);
      return { pad, peak, ratio: normal > 0 ? peak.total / normal : 0 };
    })
    .filter((b) => b.peak && b.ratio >= BURST_RATIO && b.peak.total >= BURST_MIN)
    .sort((a, b) => b.ratio - a.ratio);
  if (bursts[0]) {
    const b = bursts[0];
    facts.push(
      `Biggest burst: ${nameOf(b.pad)} launched ${int(b.peak.total)} tokens ${alignedHours[b.pad] ? `between ${hh(b.peak.hour)} and ${hh(b.peak.hour + 1)} UTC` : "in a single hour"}, ${Math.round(b.ratio)} times a normal hour.`,
    );
  }

  // Long-run toll: the lead launchpad's oldest registry cohort.
  const oldest = registry.filter((c) => c.launchpad === lead.r.launchpad).sort((a, b) => b.ageDays - a.ageDays)[0];
  const oldRate = oldest ? rate(oldest) : null;
  if (oldest && oldest.ageDays > 1 && oldRate !== null) {
    facts.push(`By day ${oldest.ageDays}, ${pct(oldRate)} of ${leadName}'s ${shortDate(oldest.launchDate)} launches are still alive.`);
  }

  const attribution = "Data: CoinGecko API. Cohorts sampled by launch hour and weighted by each hour's real launch count.";
  const thread = [
    `${headline}\n\nLaunchpad Graveyard daily, ${when}.`,
    ...packFacts(facts),
    `Check your own wallet's graveyard: ${siteUrl}\n\n${attribution}`,
  ];

  const markdown = [
    `# Launchpad Graveyard daily: ${when}`,
    "",
    `**${headline}**`,
    "",
    ...facts.map((f) => `- ${f}`),
    "",
    attribution,
    "",
  ].join("\n");

  return { launchDate, headline, facts, thread, markdown };
}

/** Packs facts into as few posts as fit under 280 characters. */
function packFacts(facts: string[]): string[] {
  const posts: string[] = [];
  let cur = "";
  for (const f of facts) {
    const next = cur ? `${cur}\n\n${f}` : f;
    if (next.length > 280 && cur) {
      posts.push(cur);
      cur = f;
    } else {
      cur = next;
    }
  }
  if (cur) posts.push(cur);
  return posts;
}
