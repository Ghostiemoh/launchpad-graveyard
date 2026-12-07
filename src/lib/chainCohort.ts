import { QUOTE_MINTS, type Launch, type SolBlock } from "./chain";
import { buildResult, scoreTokens, type ApiClient, type CohortResult } from "./collect";
import { creatorStatuses, fillMissingCreators, splitByCreator, type CreatorStatus } from "./creator";
import type { AliveRule, SurvivalResult } from "./survival";

export interface FinalizeOptions {
  client: ApiClient;
  rpc: { getBlock(slot: number): Promise<SolBlock | null>; tokenBalance(owner: string, mint: string): Promise<string> };
  launches: Launch[];
  launchDate: string;
  ageDays: number;
  rule: AliveRule;
  now?: number;
}

export interface ChainCohort {
  result: CohortResult;
  launches: Launch[];
  creatorSplit: Record<CreatorStatus, SurvivalResult>;
}

/** Scores a chain-sampled pump.fun cohort and splits survival by what the creator did. */
export async function finalizeChainCohort(o: FinalizeOptions): Promise<ChainCohort> {
  const real = o.launches.filter((l) => !QUOTE_MINTS.has(l.mint));
  const launches = await fillMissingCreators(o.rpc, real);
  const tokens = await scoreTokens(o.client, launches.map((l) => l.mint));
  const result = buildResult({
    launchpad: "pump-fun",
    launchDate: o.launchDate,
    ageDays: o.ageDays,
    source: "chain",
    rule: o.rule,
    tokens,
    now: o.now,
  });
  const status = await creatorStatuses(o.rpc, launches);
  return { result, launches, creatorSplit: splitByCreator(tokens, status, o.rule) };
}
