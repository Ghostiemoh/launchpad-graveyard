import type { TokenSnapshot } from "./survival";

interface Ref {
  id: string;
  type: string;
}

interface TokenResource {
  id: string;
  attributes: {
    address: string;
    total_reserve_in_usd?: string | null;
    volume_usd?: { h24?: string | null };
    launchpad_details?: { completed?: boolean | null } | null;
  };
  relationships?: { top_pools?: { data?: Ref[] } };
}

interface PoolResource {
  id: string;
  type: string;
  attributes: { transactions?: { h24?: { buys?: number; sells?: number } } };
}

export interface TokenMultiResponse {
  data: TokenResource[];
  included?: PoolResource[];
}

const num = (v: string | number | null | undefined): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

/** Parses /onchain/networks/solana/tokens/multi/{addresses}?include=top_pools. */
export function parseTokenMulti(res: TokenMultiResponse): TokenSnapshot[] {
  const pools = new Map((res.included ?? []).map((p) => [p.id, p]));

  return res.data.map((t) => {
    const trades24h = (t.relationships?.top_pools?.data ?? []).reduce((sum, ref) => {
      const tx = pools.get(ref.id)?.attributes.transactions?.h24;
      return sum + num(tx?.buys) + num(tx?.sells);
    }, 0);

    return {
      address: t.attributes.address,
      totalReserveUsd: num(t.attributes.total_reserve_in_usd),
      volume24hUsd: num(t.attributes.volume_usd?.h24),
      trades24h,
      graduated: t.attributes.launchpad_details?.completed === true,
    };
  });
}
