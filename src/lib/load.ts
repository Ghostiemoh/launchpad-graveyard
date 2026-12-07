import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { cacheLife } from "next/cache";
import type { BoardCohort } from "./board";
import type { CreatorStatus } from "./creator";
import type { SurvivalResult } from "./survival";

export interface ChainSummary {
  launchDate: string;
  ageDays: number;
  survival: SurvivalResult;
  creatorSplit?: Record<CreatorStatus, SurvivalResult>;
  blocksRead?: number;
}

export interface SiteData {
  cohorts: BoardCohort[];
  chain: ChainSummary[];
}

const DATA = join(process.cwd(), "data");

/** Reads collector output at build time. Missing files mean "no data yet", not an error. */
export async function loadSiteData(): Promise<SiteData> {
  "use cache";
  cacheLife("max");

  const cohorts: BoardCohort[] = [];
  const latest = join(DATA, "latest.json");
  if (existsSync(latest)) {
    const json = JSON.parse(await readFile(latest, "utf8")) as { cohorts: BoardCohort[] };
    // Drop token lists: the page only needs scores.
    for (const c of json.cohorts) {
      cohorts.push({
        launchpad: c.launchpad,
        launchDate: c.launchDate,
        ageDays: c.ageDays,
        source: c.source,
        collectedAt: c.collectedAt,
        survival: c.survival,
        weighted: c.weighted,
      });
    }
  }

  const chain: ChainSummary[] = [];
  const chainDir = join(DATA, "chain");
  if (existsSync(chainDir)) {
    for (const f of (await readdir(chainDir)).filter((n) => /^pump-fun-\d{4}-\d{2}-\d{2}\.json$/.test(n)).sort()) {
      const c = JSON.parse(await readFile(join(chainDir, f), "utf8")) as BoardCohort & ChainSummary;
      cohorts.push({
        launchpad: "pump-fun",
        launchDate: c.launchDate,
        ageDays: c.ageDays,
        source: "chain",
        collectedAt: c.collectedAt,
        survival: c.survival,
      });
      chain.push({
        launchDate: c.launchDate,
        ageDays: c.ageDays,
        survival: c.survival,
        creatorSplit: c.creatorSplit,
        blocksRead: c.blocksRead,
      });
    }
  }

  return { cohorts, chain };
}
