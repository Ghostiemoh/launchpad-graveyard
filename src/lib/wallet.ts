/**
 * Token and wallet assessment shared by /api/odds and /api/wallet.
 */
import type { BoardRow } from "./board";
import { chunk, type ApiClient } from "./collect";
import { LAUNCHPADS } from "./launchpads";
import { parseTokenPools, tokenOdds, type TokenOdds, type TokenPoolsResponse } from "./odds";
import type { Transition } from "./followups";
import { DEFAULT_RULE, isAlive, type TokenSnapshot } from "./survival";

const DAY_MS = 86_400_000;

/** Launchpad tokens looked up per wallet (one pools call each). */
export const WALLET_TOKEN_CAP = 25;

export interface Holding {
  mint: string;
  uiAmount: number;
}

type TokenAccounts = {
  value: Array<{ account: { data: { parsed: { info: { mint: string; tokenAmount: { amount: string; uiAmount: number | null } } } } } }>;
};

/** Non-zero balances from getTokenAccountsByOwner (one response per token program), merged by mint. */
export function parseHoldings(responses: TokenAccounts[]): Holding[] {
  const byMint = new Map<string, number>();
  for (const r of responses) {
    for (const a of r.value) {
      const info = a.account.data.parsed.info;
      if (info.tokenAmount.amount === "0") continue;
      byMint.set(info.mint, (byMint.get(info.mint) ?? 0) + (info.tokenAmount.uiAmount ?? 0));
    }
  }
  return [...byMint].map(([mint, uiAmount]) => ({ mint, uiAmount }));
}

/** "too-new": under a day old and not yet passing the rule; too early to call dead. */
export type TokenStatus = "alive" | "dead" | "too-new";

export interface TokenAssessment {
  mint: string;
  name: string | null;
  symbol: string | null;
  launchpad: string | null;
  launchpadName: string | null;
  launchedAt: string | null;
  ageDays: number | null;
  alive: boolean;
  status: TokenStatus;
  snapshot: TokenSnapshot;
  tracked: boolean;
  odds: TokenOdds | null;
}

export async function assessToken(
  client: ApiClient,
  mint: string,
  rows: BoardRow[],
  now = Date.now(),
  transitions: Transition[] = [],
): Promise<TokenAssessment> {
  const res = (await client.get(`/onchain/networks/solana/tokens/${mint}/pools`, {
    include: "dex,base_token",
  })) as TokenPoolsResponse;
  const token = parseTokenPools(mint, res);
  const launchedMs = token.launchedAt ? Date.parse(token.launchedAt) : NaN;
  const ageDays = Number.isFinite(launchedMs) ? (now - launchedMs) / DAY_MS : null;
  const alive = isAlive(token.snapshot, DEFAULT_RULE);
  const young = ageDays !== null && ageDays < 1;
  const status: TokenStatus = alive ? "alive" : young ? "too-new" : "dead";
  const row = rows.find((r) => r.launchpad === token.launchpad) ?? null;
  return {
    ...token,
    launchpadName: LAUNCHPADS.find((l) => l.id === token.launchpad)?.name ?? null,
    ageDays,
    alive,
    status,
    tracked: row !== null,
    // A too-new token still gets the launchpad's curve from launch.
    odds: row && ageDays !== null ? tokenOdds({ ageDays, alive: status !== "dead" }, row, transitions) : null,
  };
}

interface MultiToken {
  attributes: { address: string; price_usd?: string | null; launchpad_details?: unknown };
}

export interface WalletToken extends TokenAssessment {
  uiAmount: number;
  valueUsd: number | null;
}

export interface WalletAssessment {
  owner: string;
  tokensHeld: number;
  launchpadTokens: number;
  tokens: WalletToken[];
  summary: { alive: number; dead: number; tooNew: number; valueAliveUsd: number; valueDeadUsd: number };
}

export async function assessWallet({
  client,
  owner,
  holdings,
  rows,
  now = Date.now(),
  transitions = [],
}: {
  client: ApiClient;
  owner: string;
  holdings: Holding[];
  rows: BoardRow[];
  now?: number;
  transitions?: Transition[];
}): Promise<WalletAssessment> {
  // 1. Batch: which holdings are launchpad tokens, and their prices.
  const info = new Map<string, { price: number | null; launchpad: boolean }>();
  for (const batch of chunk(holdings.map((h) => h.mint), 30)) {
    const res = (await client.get(`/onchain/networks/solana/tokens/multi/${batch.join(",")}`)) as { data: MultiToken[] };
    for (const t of res.data) {
      const price = Number(t.attributes.price_usd);
      info.set(t.attributes.address, {
        price: Number.isFinite(price) && t.attributes.price_usd != null ? price : null,
        launchpad: t.attributes.launchpad_details != null,
      });
    }
  }

  const candidates = holdings
    .filter((h) => info.get(h.mint)?.launchpad)
    .map((h) => {
      const price = info.get(h.mint)?.price ?? null;
      return { ...h, valueUsd: price === null ? null : price * h.uiAmount };
    })
    .sort((a, b) => (b.valueUsd ?? 0) - (a.valueUsd ?? 0) || b.uiAmount - a.uiAmount);

  // 2. Per token: launchpad, age, status, odds.
  const tokens: WalletToken[] = [];
  for (const c of candidates.slice(0, WALLET_TOKEN_CAP)) {
    try {
      tokens.push({ ...(await assessToken(client, c.mint, rows, now, transitions)), uiAmount: c.uiAmount, valueUsd: c.valueUsd });
    } catch {
      // A token CoinGecko can't describe is skipped rather than failing the whole wallet.
    }
  }

  const summary = { alive: 0, dead: 0, tooNew: 0, valueAliveUsd: 0, valueDeadUsd: 0 };
  for (const t of tokens) {
    if (t.status === "alive") {
      summary.alive++;
      summary.valueAliveUsd += t.valueUsd ?? 0;
    } else if (t.status === "dead") {
      summary.dead++;
      summary.valueDeadUsd += t.valueUsd ?? 0;
    } else {
      summary.tooNew++;
    }
  }

  return { owner, tokensHeld: holdings.length, launchpadTokens: candidates.length, tokens, summary };
}
