/**
 * Lifespans from hourly pool OHLCV for every registered launch day.
 * Writes data/lifespans/<date>/<launchpad>.json (per token, reused next run:
 * dead tokens are not fetched again) and data/lifespans.json (summary).
 *
 * Usage: npm run lifespans
 * Env: COINGECKO_API_KEY (required), LAUNCHPADS (comma list, default all),
 *      PER_HOUR (tokens sampled per launch hour, default 8)
 */
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createClient } from "../src/lib/client";
import { parseList } from "../src/lib/env";
import {
  DEAD_AFTER_HOURS,
  LIFESPAN_METHOD,
  MIN_HOUR_USD,
  PER_HOUR,
  measureLifespans,
  summarizeLifespans,
  type LifespanCohort,
} from "../src/lib/lifespan";
import { LAUNCHPADS } from "../src/lib/launchpads";
import type { HourStratum } from "../src/lib/strata";

const REGISTRY = "data/registry";
const OUT = "data/lifespans";
const MAX_DAYS = 31;
const log = (s: string) => process.stdout.write(`${s}\n`);

async function readJson<T>(file: string): Promise<T | null> {
  return existsSync(file) ? (JSON.parse(await readFile(file, "utf8")) as T) : null;
}

async function main() {
  const client = createClient({ apiKey: process.env.COINGECKO_API_KEY ?? "" });
  const only = parseList(process.env.LAUNCHPADS);
  const perHour = Number(process.env.PER_HOUR ?? PER_HOUR);
  const now = Math.floor(Date.now() / 1000);
  const today = new Date(now * 1000).toISOString().slice(0, 10);

  const dates = existsSync(REGISTRY) ? (await readdir(REGISTRY)).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort() : [];
  const byLaunchpad = new Map<string, LifespanCohort[]>();

  for (const date of dates) {
    // Only finished launch days, and not past the OHLCV window.
    if (date >= today || (now - Date.parse(`${date}T00:00:00Z`) / 1000) / 86_400 > MAX_DAYS) continue;
    for (const { id } of LAUNCHPADS) {
      if (only && !only.includes(id)) continue;
      const reg = await readJson<{ hours?: HourStratum[] }>(join(REGISTRY, date, `${id}.json`));
      if (!reg?.hours?.some((h) => h.mints.length)) continue;

      const file = join(OUT, date, `${id}.json`);
      const previous = await readJson<LifespanCohort>(file);
      let cohort = previous;
      if (!previous || (previous.method ?? 1) !== LIFESPAN_METHOD || previous.tokens.some((t) => !t.dead)) {
        cohort = await measureLifespans({ client, launchpad: id, launchDate: date, hours: reg.hours, previous, now, perHour });
        await mkdir(join(OUT, date), { recursive: true });
        await writeFile(file, JSON.stringify(cohort) + "\n");
        const dead = cohort.tokens.filter((t) => t.dead).length;
        log(`${date} ${id}: ${cohort.tokens.length} tokens, ${dead} dead`);
      }
      if (cohort) byLaunchpad.set(id, [...(byLaunchpad.get(id) ?? []), cohort]);
    }
  }

  const launchpads = [...byLaunchpad.entries()]
    .map(([id, cohorts]) => summarizeLifespans(id, cohorts))
    .filter((s) => s !== null);
  await writeFile(
    "data/lifespans.json",
    JSON.stringify({ measuredAt: new Date(now * 1000).toISOString(), minHourUsd: MIN_HOUR_USD, deadAfterHours: DEAD_AFTER_HOURS, launchpads }, null, 2) + "\n",
  );
  for (const s of launchpads) {
    log(`${s.launchpad}: median ${s.medianHours ?? "n/a"}h, ${s.sampled} sampled, alive at 24h ${(s.at.h24 * 100).toFixed(1)}%`);
  }
}

main().catch((e) => {
  process.stderr.write(`${e instanceof Error ? e.message : e}\n`);
  process.exit(1);
});
