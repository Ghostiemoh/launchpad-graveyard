import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { cacheLife } from "next/cache";
import type { CreatorStatus } from "./creator";
import { buildBoard, type BoardCohort } from "./board";
import { buildCertificate, type Certificate } from "./certificate";
import { createRpc } from "./chain";
import { createClient } from "./client";
import type { IndexBias } from "./indexBias";
import { isMint } from "./odds";
import { assessWallet, type WalletAssessment } from "./wallet";
import { buildHoldCurve, type HoldCurve } from "./hold";
import type { LifespanCohort, LifespanSummary } from "./lifespan";
import { measureTransitions, parseFollowups, type FollowupLine, type Transition } from "./followups";
import { graduationStats, type GraduationStat } from "./graduation";
import { DEFAULT_RULE, type SurvivalResult, type TokenSnapshot } from "./survival";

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
  graduation: GraduationStat[];
}

const DATA = join(process.cwd(), "data");

export interface SiteReport {
  launchDate: string;
  headline: string;
  facts: string[];
  thread: string[];
  generatedAt: string;
}

/** Measured transitions from every saved cohort's follow-up records. */
export async function loadTransitions(): Promise<Transition[]> {
  "use cache";
  cacheLife("max");
  const root = join(DATA, "followups");
  if (!existsSync(root)) return [];
  const cohorts: Array<{ launchpad: string; lines: FollowupLine[] }> = [];
  for (const date of await readdir(root)) {
    for (const f of (await readdir(join(root, date))).filter((n) => n.endsWith(".jsonl"))) {
      cohorts.push({ launchpad: f.replace(/\.jsonl$/, ""), lines: parseFollowups(await readFile(join(root, date, f), "utf8")) });
    }
  }
  return measureTransitions(cohorts);
}

/** The latest daily report, if the report step has run. */
export async function loadReport(): Promise<SiteReport | null> {
  "use cache";
  cacheLife("max");
  const file = join(DATA, "report.json");
  if (!existsSync(file)) return null;
  return JSON.parse(await readFile(file, "utf8")) as SiteReport;
}

/** Reads collector output at build time. Missing files mean "no data yet", not an error. */
export async function loadSiteData(): Promise<SiteData> {
  "use cache";
  cacheLife("max");

  const cohorts: BoardCohort[] = [];
  let graduation: GraduationStat[] = [];
  const latest = join(DATA, "latest.json");
  if (existsSync(latest)) {
    const json = JSON.parse(await readFile(latest, "utf8")) as { cohorts: Array<BoardCohort & { tokens?: TokenSnapshot[] }> };
    graduation = graduationStats(json.cohorts, DEFAULT_RULE);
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

  return { cohorts, chain, graduation };
}

/** The megafilter drop-off measurement (scripts/measure-index.ts), if it has run. */
export async function loadIndexBias(): Promise<IndexBias | null> {
  "use cache";
  cacheLife("max");
  const file = join(DATA, "method.json");
  if (!existsSync(file)) return null;
  return JSON.parse(await readFile(file, "utf8")) as IndexBias;
}

export interface LifespanFile {
  measuredAt: string;
  minHourUsd: number;
  deadAfterHours: number;
  launchpads: LifespanSummary[];
}

/** Lifespan summary (scripts/lifespans.ts), if it has run. */
export async function loadLifespans(): Promise<LifespanFile | null> {
  "use cache";
  cacheLife("max");
  const file = join(DATA, "lifespans.json");
  if (!existsSync(file)) return null;
  return JSON.parse(await readFile(file, "utf8")) as LifespanFile;
}

/** Hold-or-exit curves per launchpad, from the saved per-token lifespans (data/lifespans/<date>/<launchpad>.json). */
export async function loadHoldCurves(): Promise<Record<string, HoldCurve>> {
  "use cache";
  cacheLife("max");
  const root = join(DATA, "lifespans");
  if (!existsSync(root)) return {};
  const byLaunchpad = new Map<string, LifespanCohort[]>();
  for (const date of (await readdir(root)).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))) {
    for (const f of (await readdir(join(root, date))).filter((n) => n.endsWith(".json"))) {
      const c = JSON.parse(await readFile(join(root, date, f), "utf8")) as LifespanCohort;
      byLaunchpad.set(c.launchpad, [...(byLaunchpad.get(c.launchpad) ?? []), c]);
    }
  }
  const out: Record<string, HoldCurve> = {};
  for (const [id, cohorts] of byLaunchpad) {
    const c = buildHoldCurve(id, cohorts);
    if (c) out[id] = c;
  }
  return out;
}

/** A token's death certificate, cached for an hour so shared links don't spend API calls. Throws on failure, so failures aren't cached. */
async function cachedCertificate(mint: string): Promise<Certificate> {
  "use cache";
  cacheLife("hours");
  const lifespans = await loadLifespans();
  const curves = Object.fromEntries((lifespans?.launchpads ?? []).map((l) => [l.launchpad, l.curve]));
  const apiKey = process.env.COINGECKO_API_KEY ?? "";
  return buildCertificate(createClient({ apiKey, maxRetries: 1 }), mint, Math.floor(Date.now() / 1000), curves, await loadHoldCurves());
}

export async function loadCertificate(mint: string): Promise<Certificate | null> {
  if (!process.env.COINGECKO_API_KEY || !isMint(mint)) return null;
  try {
    return await cachedCertificate(mint);
  } catch {
    return null;
  }
}

export interface WalletReceipt {
  owner: string;
  launchpadTokens: number;
  summary: WalletAssessment["summary"];
  /** Dead tokens, most value first, for the receipt. */
  dead: Array<{ mint: string; label: string; launchpad: string | null; valueUsd: number | null }>;
}

/** A wallet's launchpad graveyard, cached for an hour so shared links don't spend calls. Throws on failure, so failures aren't cached. */
async function cachedWalletReceipt(owner: string): Promise<WalletReceipt> {
  "use cache";
  cacheLife("hours");
  const rpc = createRpc(process.env.RPC_URL || "https://api.mainnet-beta.solana.com", { perMinute: 120, maxRetries: 2 });
  const holdings = await rpc.getHoldings(owner);
  const { cohorts } = await loadSiteData();
  const w = await assessWallet({
    client: createClient({ apiKey: process.env.COINGECKO_API_KEY ?? "", maxRetries: 1 }),
    owner,
    holdings,
    rows: buildBoard(cohorts).rows,
    transitions: await loadTransitions(),
  });
  return {
    owner,
    launchpadTokens: w.launchpadTokens,
    summary: w.summary,
    dead: w.tokens
      .filter((t) => t.status === "dead")
      .sort((a, b) => (b.valueUsd ?? 0) - (a.valueUsd ?? 0))
      .map((t) => ({ mint: t.mint, label: t.symbol ?? t.name ?? `${t.mint.slice(0, 6)}…`, launchpad: t.launchpadName, valueUsd: t.valueUsd })),
  };
}

export async function loadWalletReceipt(owner: string): Promise<WalletReceipt | null> {
  if (!process.env.COINGECKO_API_KEY || !isMint(owner)) return null;
  try {
    return await cachedWalletReceipt(owner);
  } catch {
    return null;
  }
}
