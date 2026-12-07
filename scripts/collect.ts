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
import { buildResult, gatherMints, scoreTokens, summarize, type CohortResult } from "../src/lib/collect";
import { parseList } from "../src/lib/env";
import { LAUNCHPADS } from "../src/lib/launchpads";
import { cohortAgeDays, launchDatesToRegister, utcDayWindows } from "../src/lib/registry";
import { DEFAULT_RULE } from "../src/lib/survival";

const REGISTRY = "data/registry";
const MAX_TRACK_DAYS = 31;

interface RegistryFile {
  launchpad: string;
  launchDate: string;
  registeredAt: string;
  pagesPerWindow: number;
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
      if (existsSync(file)) continue;
      const mints = await gatherMints({ client, launchpad, windows: utcDayWindows(date, now), pagesPerWindow });
      const entry: RegistryFile = {
        launchpad,
        launchDate: date,
        registeredAt: new Date(now * 1000).toISOString(),
        pagesPerWindow,
        mints,
      };
      await mkdir(join(REGISTRY, date), { recursive: true });
      await writeFile(file, JSON.stringify(entry));
      log(`registered ${launchpad} ${date}: ${mints.length} launches`);
    }
  }

  // 2. Re-score every tracked cohort.
  const results: CohortResult[] = [];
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
      results.push(r);
      const pct = r.survival.rate === null ? "n/a" : `${(r.survival.rate * 100).toFixed(1)}%`;
      log(`${entry.launchpad} ${date} (d${ageDays}): ${r.survival.alive}/${r.survival.total} alive (${pct})`);
    }
  }

  if (results.length === 0) throw new Error("No cohorts scored; check LAUNCHPADS and the registry");

  await writeFile("data/latest.json", JSON.stringify({ generatedAt: new Date().toISOString(), cohorts: results }));
  await appendFile("data/history.jsonl", results.map((r) => JSON.stringify(summarize(r))).join("\n") + "\n");
}

main().catch((err: unknown) => {
  process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
