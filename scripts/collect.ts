/**
 * Collects 1/7/30-day survival cohorts for each launchpad.
 * Writes data/latest.json (full token lists, overwritten) and appends
 * one summary line per cohort to data/history.jsonl.
 *
 * Env: COINGECKO_API_KEY (required), PAGES_PER_WINDOW (default 3),
 *      LAUNCHPADS (comma list of ids, default all), AGES (default 1,7,30)
 */
import { appendFile, mkdir, writeFile } from "node:fs/promises";
import { createClient } from "../src/lib/client";
import { COHORT_AGES } from "../src/lib/cohort";
import { collectCohort, summarize, type CohortResult } from "../src/lib/collect";
import { parseList } from "../src/lib/env";
import { LAUNCHPADS } from "../src/lib/launchpads";
import { DEFAULT_RULE } from "../src/lib/survival";

async function main() {
  const client = createClient({ apiKey: process.env.COINGECKO_API_KEY ?? "" });
  const pagesPerWindow = Number(process.env.PAGES_PER_WINDOW ?? 3);
  const launchpads = parseList(process.env.LAUNCHPADS) ?? LAUNCHPADS.map((l) => l.id);
  const ages = parseList(process.env.AGES)?.map(Number) ?? [...COHORT_AGES];

  const results: CohortResult[] = [];
  for (const launchpad of launchpads) {
    for (const ageDays of ages) {
      const started = Date.now();
      const r = await collectCohort({ client, launchpad, ageDays, pagesPerWindow, rule: DEFAULT_RULE });
      results.push(r);
      const pct = r.survival.rate === null ? "n/a" : `${(r.survival.rate * 100).toFixed(1)}%`;
      process.stdout.write(
        `${launchpad} d${ageDays}: ${r.survival.alive}/${r.survival.total} alive (${pct}) in ${((Date.now() - started) / 1000).toFixed(0)}s\n`,
      );
    }
  }

  if (results.length === 0) throw new Error("No cohorts collected; check LAUNCHPADS and AGES");

  await mkdir("data", { recursive: true });
  await writeFile("data/latest.json", JSON.stringify({ generatedAt: new Date().toISOString(), cohorts: results }));
  await appendFile("data/history.jsonl", results.map((r) => JSON.stringify(summarize(r))).join("\n") + "\n");
}

main().catch((err: unknown) => {
  process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
