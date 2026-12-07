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
  attributes: {
    reserve_in_usd?: string | null;
    volume_usd?: { h24?: string | null };
    transactions?: { h24?: { buys?: number; sells?: number } };
  };
}

export interface TokenMultiResponse {
  data: TokenResource[];
  included?: PoolResource[];
}

const num = (v: string | number | null | undefined): number => {
  if (v === null || v === undefined || v === "") return 0;
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

/** Token-level total when the API has one; fresh tokens come back null. */
const present = (v: string | null | undefined): boolean => v !== null && v !== undefined && v !== "";

/** Parses /onchain/networks/solana/tokens/multi/{addresses}?include=top_pools. */
export function parseTokenMulti(res: TokenMultiResponse): TokenSnapshot[] {
  const pools = new Map((res.included ?? []).map((p) => [p.id, p]));

  return res.data.map((t) => {
    const top = (t.relationships?.top_pools?.data ?? [])
      .map((ref) => pools.get(ref.id)?.attributes)
      .filter((a) => a !== undefined);

    const sum = (pick: (a: PoolResource["attributes"]) => number) => top.reduce((s, a) => s + pick(a), 0);
    const trades24h = sum((a) => num(a.transactions?.h24?.buys) + num(a.transactions?.h24?.sells));

    const reserve = t.attributes.total_reserve_in_usd;
    const volume = t.attributes.volume_usd?.h24;

    return {
      address: t.attributes.address,
      totalReserveUsd: present(reserve) ? num(reserve) : sum((a) => num(a.reserve_in_usd)),
      volume24hUsd: present(volume) ? num(volume) : sum((a) => num(a.volume_usd?.h24)),
      trades24h,
      graduated: t.attributes.launchpad_details?.completed === true,
    };
  });
}
