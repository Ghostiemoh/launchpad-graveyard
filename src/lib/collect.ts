import { megafilterParams, type Params } from "./client";
import type { AgeWindow } from "./cohort";
import { parseTokenMulti, type TokenMultiResponse } from "./parse";
import { survivalRate, type AliveRule, type SurvivalResult, type TokenSnapshot } from "./survival";

export interface ApiClient {
  get(path: string, params?: Params): Promise<unknown>;
}

interface MegafilterResponse {
  data: Array<{ relationships?: { base_token?: { data?: { id?: string } } } }>;
}

const PAGE_SIZE = 20;
const BATCH_SIZE = 30;

export function chunk<T>(items: T[], n: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += n) out.push(items.slice(i, i + n));
  return out;
}

/** "solana_<mint>" -> "<mint>" */
const mintFromId = (id: string) => id.replace(/^solana_/, "");

export interface GatherOptions {
  client: ApiClient;
  launchpad: string;
  windows: AgeWindow[];
  pagesPerWindow: number;
}

/**
 * Samples launch mints from megafilter across the given age windows.
 * Only valid for pools under ~150h old: past that, megafilter drops dead pools.
 */
export async function gatherMints({ client, launchpad, windows, pagesPerWindow }: GatherOptions): Promise<string[]> {
  const mints = new Set<string>();
  for (const w of windows) {
    for (let page = 1; page <= pagesPerWindow; page++) {
      const res = (await client.get(
        "/onchain/pools/megafilter",
        megafilterParams(launchpad, w, page),
      )) as MegafilterResponse;
      for (const p of res.data) {
        const id = p.relationships?.base_token?.data?.id;
        if (id) mints.add(mintFromId(id));
      }
      if (res.data.length < PAGE_SIZE) break;
    }
  }
  return [...mints];
}

/**
 * Scores mints through tokens/multi. A mint CoinGecko does not return has no
 * market, so it counts as dead rather than dropping out of the denominator.
 */
export async function scoreTokens(client: ApiClient, mints: string[]): Promise<TokenSnapshot[]> {
  const tokens: TokenSnapshot[] = [];
  for (const batch of chunk(mints, BATCH_SIZE)) {
    const res = (await client.get(`/onchain/networks/solana/tokens/multi/${batch.join(",")}`, {
      include: "top_pools",
    })) as TokenMultiResponse;
    tokens.push(...parseTokenMulti(res));
  }
  const known = new Set(tokens.map((t) => t.address));
  for (const m of mints) {
    if (!known.has(m)) tokens.push({ address: m, totalReserveUsd: 0, volume24hUsd: 0, trades24h: 0, graduated: false });
  }
  return tokens;
}

export type CohortSource = "registry" | "chain";

export interface CohortResult {
  launchpad: string;
  launchDate: string;
  ageDays: number;
  source: CohortSource;
  collectedAt: string;
  rule: AliveRule;
  survival: SurvivalResult;
  graduation: { count: number; rate: number | null };
  tokens: TokenSnapshot[];
}

export interface BuildOptions {
  launchpad: string;
  launchDate: string;
  ageDays: number;
  source: CohortSource;
  rule: AliveRule;
  tokens: TokenSnapshot[];
  now?: number;
}

export function buildResult({ tokens, rule, now = Date.now(), ...meta }: BuildOptions): CohortResult {
  const graduated = tokens.filter((t) => t.graduated).length;
  return {
    ...meta,
    collectedAt: new Date(now).toISOString(),
    rule,
    survival: survivalRate(tokens, rule),
    graduation: { count: graduated, rate: tokens.length ? graduated / tokens.length : null },
    tokens,
  };
}

export type CohortSummary = Omit<CohortResult, "tokens"> & { sampled: number };

/** Compact form for the append-only history file. */
export function summarize({ tokens, ...rest }: CohortResult): CohortSummary {
  return { ...rest, sampled: tokens.length };
}
