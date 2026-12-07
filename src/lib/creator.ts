/**
 * Creator behaviour: did the wallet that launched a token keep its launch
 * buy, or sell it? Measured as current balance vs the balance right after
 * the create transaction. This is the state at scoring time, so it shows
 * association with survival, not cause.
 */
import { findLaunches, PUMP_PROGRAM, type Launch, type SolBlock } from "./chain";
import { survivalRate, type AliveRule, type SurvivalResult, type TokenSnapshot } from "./survival";

export type CreatorStatus = "holds" | "sold-some" | "sold-all" | "no-buy" | "unknown";

export const CREATOR_STATUSES: CreatorStatus[] = ["holds", "sold-some", "sold-all", "no-buy", "unknown"];

export function classifyCreator(launchBuy: string, current: string): CreatorStatus {
  const buy = BigInt(launchBuy);
  const now = BigInt(current);
  if (buy === BigInt(0)) return "no-buy";
  if (now === BigInt(0)) return "sold-all";
  if (now < buy) return "sold-some";
  return "holds";
}

export interface BalanceRpc {
  /** Raw amount of `mint` held across all of `owner`'s token accounts. */
  tokenBalance(owner: string, mint: string): Promise<string>;
}

export async function creatorStatuses(rpc: BalanceRpc, launches: Launch[]): Promise<Map<string, CreatorStatus>> {
  const out = new Map<string, CreatorStatus>();
  for (const l of launches) {
    if (!l.creator) {
      out.set(l.mint, "unknown");
    } else if (BigInt(l.creatorBuy ?? "0") === BigInt(0)) {
      out.set(l.mint, "no-buy");
    } else {
      out.set(l.mint, classifyCreator(l.creatorBuy, await rpc.tokenBalance(l.creator, l.mint)));
    }
  }
  return out;
}

export function splitByCreator(
  tokens: TokenSnapshot[],
  status: ReadonlyMap<string, CreatorStatus>,
  rule: AliveRule,
): Record<CreatorStatus, SurvivalResult> {
  const groups = Object.fromEntries(CREATOR_STATUSES.map((s) => [s, [] as TokenSnapshot[]])) as Record<CreatorStatus, TokenSnapshot[]>;
  for (const t of tokens) groups[status.get(t.address) ?? "unknown"].push(t);
  return Object.fromEntries(CREATOR_STATUSES.map((s) => [s, survivalRate(groups[s], rule)])) as Record<
    CreatorStatus,
    SurvivalResult
  >;
}

/** Launches saved before creators were tracked: re-read their block to recover creator and launch buy. */
export async function fillMissingCreators(
  rpc: { getBlock(slot: number): Promise<SolBlock | null> },
  launches: Launch[],
  program = PUMP_PROGRAM,
): Promise<Launch[]> {
  const out: Launch[] = [];
  for (const l of launches) {
    if (l.creator !== undefined && l.creatorBuy !== undefined) {
      out.push(l);
      continue;
    }
    const block = await rpc.getBlock(l.slot);
    const found = block ? findLaunches(block, program).find((f) => f.mint === l.mint) : undefined;
    out.push({ ...l, creator: found?.creator ?? null, creatorBuy: found?.creatorBuy ?? "0" });
  }
  return out;
}
