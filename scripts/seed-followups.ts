/**
 * One-off: seeds data/followups from the current data/latest.json, so the
 * next scheduled run already yields measured transitions. Safe to re-run:
 * it skips cohorts that already have a line from this collection time.
 */
import { existsSync } from "node:fs";
import { appendFile, mkdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import type { CohortResult } from "../src/lib/collect";
import { followupLine, parseFollowups } from "../src/lib/followups";

async function main() {
  const { cohorts } = JSON.parse(await readFile("data/latest.json", "utf8")) as { cohorts: CohortResult[] };
  let written = 0;
  for (const c of cohorts) {
    if (c.source !== "registry") continue;
    const dir = join("data/followups", c.launchDate);
    const file = join(dir, `${c.launchpad}.jsonl`);
    if (existsSync(file) && parseFollowups(await readFile(file, "utf8")).some((l) => l.at === c.collectedAt)) continue;
    await mkdir(dir, { recursive: true });
    await appendFile(file, JSON.stringify(followupLine(c.tokens, c.rule, c.collectedAt, c.ageDays)) + "\n");
    written++;
  }
  process.stdout.write(`seeded ${written} follow-up lines\n`);
}

main().catch((err: unknown) => {
  process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
