/**
 * 1. Register: for each finished UTC launch day still fully listed on
 *    megafilter (< ~150h old), save a sample of launch mints per launchpad
 *    to data/registry/<date>/<launchpad>.json. Existing files are never
 *    overwritten: the first capture is the cohort's fixed denominator.
 * 2. Re-score: score every registered cohort up to 31 days old through
 *    tokens/multi. Writes data/latest.json and appends data/history.jsonl.
 *
 * Env: COINGECKO_API_KEY (required), PAGES_PER_WINDOW (default 3),
 *      LAUNCHPADS (comma list of ids, default all)
 */
import { appendFile, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { createClient } from "../src/lib/client";
import { buildResult, scoreTokens, summarize, type CohortResult } from "../src/lib/collect";
import { parseList } from "../src/lib/env";
import { followupLine } from "../src/lib/followups";
import { LAUNCHPADS } from "../src/lib/launchpads";
import { cohortAgeDays, launchDatesToRegister, utcDayWindows } from "../src/lib/registry";
import { gatherHours, weightedSurvival, type HourStratum, type WeightedSurvival } from "../src/lib/strata";
import { DEFAULT_RULE } from "../src/lib/survival";

const REGISTRY = "data/registry";
const FOLLOWUPS = "data/followups";
const MAX_TRACK_DAYS = 31;

interface RegistryFile {
  launchpad: string;
  launchDate: string;
  registeredAt: string;
  pagesPerWindow: number;
  /** Sample per UTC launch hour with the hour's true launch count (absent in early files). */
  hours?: HourStratum[];
  /** Hour windows computed at query time, so hour labels are true UTC hours (absent before 9 Dec). */
  alignedHours?: boolean;
  mints: string[];
}

const log = (s: string) => process.stdout.write(`${s}\n`);

async function main() {
  const client = createClient({ apiKey: process.env.COINGECKO_API_KEY ?? "" });
  const pagesPerWindow = Number(process.env.PAGES_PER_WINDOW ?? 3);
  const launchpads = parseList(process.env.LAUNCHPADS) ?? LAUNCHPADS.map((l) => l.id);
  const now = Math.floor(Date.now() / 1000);

  // 1. Register new launch days.
  for (const date of launchDatesToRegister(now)) {
    for (const launchpad of launchpads) {
      const file = join(REGISTRY, date, `${launchpad}.json`);
      // Re-capture files saved before hour strata existed, while the day is still fully listed.
      if (existsSync(file) && (JSON.parse(await readFile(file, "utf8")) as RegistryFile).hours) continue;
      // Each hour's window is computed at query time: a long run would otherwise drift off the UTC day.
      const hours = await gatherHours({
        client,
        launchpad,
        windows: (h) => utcDayWindows(date, Math.floor(Date.now() / 1000))[h],
        pagesPerWindow,
      });
      const entry: RegistryFile = {
        launchpad,
        launchDate: date,
        registeredAt: new Date(now * 1000).toISOString(),
        pagesPerWindow,
        hours,
        alignedHours: true,
        mints: [...new Set(hours.flatMap((h) => h.mints))],
      };
      await mkdir(join(REGISTRY, date), { recursive: true });
      await writeFile(file, JSON.stringify(entry));
      const population = hours.reduce((sum, h) => sum + h.total, 0);
      log(`registered ${launchpad} ${date}: sampled ${entry.mints.length} of ${population} launches`);
    }
  }

  // 2. Re-score every tracked cohort.
  const results: Array<CohortResult & { weighted?: WeightedSurvival }> = [];
  const dates = existsSync(REGISTRY) ? (await readdir(REGISTRY)).sort() : [];
  for (const date of dates) {
    const ageDays = cohortAgeDays(date, now);
    if (ageDays > MAX_TRACK_DAYS) continue;
    for (const name of (await readdir(join(REGISTRY, date))).sort()) {
      const entry = JSON.parse(await readFile(join(REGISTRY, date, name), "utf8")) as RegistryFile;
      if (!launchpads.includes(entry.launchpad)) continue;
      const tokens = await scoreTokens(client, entry.mints);
      const r = buildResult({
        launchpad: entry.launchpad,
        launchDate: date,
        ageDays,
        source: "registry",
        rule: DEFAULT_RULE,
        tokens,
      });
      const weighted = entry.hours ? weightedSurvival(entry.hours, tokens, DEFAULT_RULE) : undefined;
      results.push({ ...r, weighted });

      // Follow-up: which of this cohort's tokens are alive at this age (for measured transitions).
      await mkdir(join(FOLLOWUPS, date), { recursive: true });
      await appendFile(
        join(FOLLOWUPS, date, `${entry.launchpad}.jsonl`),
        JSON.stringify(followupLine(tokens, DEFAULT_RULE, r.collectedAt, ageDays)) + "\n",
      );
      const pct = (v: number | null | undefined) => (v === null || v === undefined ? "n/a" : `${(v * 100).toFixed(1)}%`);
      log(
        `${entry.launchpad} ${date} (d${ageDays}): ${r.survival.alive}/${r.survival.total} alive (${pct(r.survival.rate)})` +
          (weighted ? `, hour-weighted ${pct(weighted.rate)} of ${weighted.population} launches` : ""),
      );
    }
  }

  if (results.length === 0) throw new Error("No cohorts scored; check LAUNCHPADS and the registry");

  await writeFile("data/latest.json", JSON.stringify({ generatedAt: new Date().toISOString(), cohorts: results }));
  await appendFile("data/history.jsonl", results.map((r) => JSON.stringify({ ...summarize(r), weighted: r.weighted })).join("\n") + "\n");
}

main().catch((err: unknown) => {
  process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
