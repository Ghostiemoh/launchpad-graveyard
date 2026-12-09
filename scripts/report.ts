/**
 * Builds the daily report from data/latest.json and the registry's hour
 * strata. Writes data/report.json (latest) and data/reports/<date>.md.
 *
 * Env: SITE_URL (link used in the thread; defaults to the repo until deployed)
 */
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { BoardCohort } from "../src/lib/board";
import type { LifespanSummary } from "../src/lib/lifespan";
import { buildReport } from "../src/lib/report";
import type { HourStratum } from "../src/lib/strata";

const SITE_URL = process.env.SITE_URL || "https://lpgy.ghostiemoh.com";

async function main() {
  const { cohorts } = JSON.parse(await readFile("data/latest.json", "utf8")) as { cohorts: BoardCohort[] };
  const day1 = cohorts.filter((c) => c.source === "registry" && c.ageDays === 1).map((c) => c.launchDate).sort().at(-1);
  if (!day1) throw new Error("No day-1 cohort in data/latest.json");

  const hours: Record<string, HourStratum[]> = {};
  const alignedHours: Record<string, boolean> = {};
  const dir = join("data/registry", day1);
  if (existsSync(dir)) {
    for (const c of cohorts.filter((x) => x.launchDate === day1)) {
      const file = join(dir, `${c.launchpad}.json`);
      if (!existsSync(file)) continue;
      const entry = JSON.parse(await readFile(file, "utf8")) as { hours?: HourStratum[]; alignedHours?: boolean };
      if (entry.hours) hours[c.launchpad] = entry.hours.map((h) => ({ ...h, mints: [] }));
      alignedHours[c.launchpad] = entry.alignedHours === true;
    }
  }

  const lifespans = existsSync("data/lifespans.json")
    ? (JSON.parse(await readFile("data/lifespans.json", "utf8")) as { launchpads: LifespanSummary[] }).launchpads
    : [];
  const report = buildReport({ cohorts, hours, siteUrl: SITE_URL, lifespans, alignedHours });
  if (!report) throw new Error("Not enough data for a report");

  await mkdir("data/reports", { recursive: true });
  await writeFile("data/report.json", JSON.stringify({ ...report, generatedAt: new Date().toISOString() }, null, 2));
  await writeFile(join("data/reports", `${report.launchDate}.md`), report.markdown);
  process.stdout.write(`${report.headline}\n${report.facts.map((f) => `- ${f}`).join("\n")}\n`);
}

main().catch((err: unknown) => {
  process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
