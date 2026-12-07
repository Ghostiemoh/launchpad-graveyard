import { megafilterParams, type Params } from "./client";
import { cohortWindows } from "./cohort";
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

export interface CohortResult {
  launchpad: string;
  ageDays: number;
  collectedAt: string;
  rule: AliveRule;
  survival: SurvivalResult;
  graduation: { count: number; rate: number | null };
  tokens: TokenSnapshot[];
}

export interface CollectOptions {
  client: ApiClient;
  launchpad: string;
  ageDays: number;
  pagesPerWindow: number;
  rule: AliveRule;
  now?: () => number;
}

export async function collectCohort({
  client,
  launchpad,
  ageDays,
  pagesPerWindow,
  rule,
  now = Date.now,
}: CollectOptions): Promise<CohortResult> {
  const mints = new Set<string>();

  for (const w of cohortWindows(ageDays)) {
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

  const tokens: TokenSnapshot[] = [];
  for (const batch of chunk([...mints], BATCH_SIZE)) {
    const res = (await client.get(`/onchain/networks/solana/tokens/multi/${batch.join(",")}`, {
      include: "top_pools",
    })) as TokenMultiResponse;
    tokens.push(...parseTokenMulti(res));
  }

  const graduated = tokens.filter((t) => t.graduated).length;
  return {
    launchpad,
    ageDays,
    collectedAt: new Date(now()).toISOString(),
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
