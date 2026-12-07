import { appendFile, mkdir, writeFile } from "node:fs/promises";
import type { ChainCohort } from "../src/lib/chainCohort";
import { summarize } from "../src/lib/collect";

const pct = (v: number | null) => (v === null ? "n/a" : `${(v * 100).toFixed(1)}%`);

/** Logs and saves a finished chain cohort to data/chain and the history file. */
export async function writeChainCohort(c: ChainCohort, extra: Record<string, unknown> = {}) {
  const { result, launches, creatorSplit } = c;
  const s = result.survival;
  const log = (line: string) => process.stdout.write(`${line}\n`);

  log(
    `pump-fun ${result.launchDate} d${result.ageDays} (chain): ${s.alive}/${s.total} alive ` +
      `(${pct(s.rate)}, 95% CI ${pct(s.low)}..${pct(s.high)}), graduated ${result.graduation.count}`,
  );
  for (const [status, r] of Object.entries(creatorSplit)) {
    if (r.total) log(`  creator ${status}: ${r.alive}/${r.total} alive (${pct(r.rate)}, CI ${pct(r.low)}..${pct(r.high)})`);
  }

  await mkdir("data/chain", { recursive: true });
  await writeFile(
    `data/chain/pump-fun-${result.launchDate}.json`,
    JSON.stringify({ ...result, ...extra, creatorSplit, launches }),
  );
  await appendFile("data/history.jsonl", JSON.stringify({ ...summarize(result), creatorSplit }) + "\n");
}
