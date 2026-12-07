import { describe, expect, it } from "vitest";
import { finalizeChainCohort } from "./chainCohort";
import type { Launch } from "./chain";
import type { ApiClient } from "./collect";
import { DEFAULT_RULE } from "./survival";

const WSOL = "So11111111111111111111111111111111111111112";

/** tokens/multi fake: "live*" mints trade, everything else is dead. */
const client: ApiClient = {
  get: async (path) => {
    const addrs = path.split("/").pop()!.split(",");
    return {
      data: addrs.map((a) => ({
        id: `solana_${a}`,
        type: "token",
        attributes: { address: a, total_reserve_in_usd: "5000", volume_usd: { h24: "2000" } },
        relationships: { top_pools: { data: [{ id: `solana_p_${a}`, type: "pool" }] } },
      })),
      included: addrs.map((a) => ({
        id: `solana_p_${a}`,
        type: "pool",
        attributes: { transactions: { h24: { buys: a.startsWith("live") ? 50 : 0, sells: 0 } } },
      })),
    };
  },
};

const l = (mint: string, creator: string | null, creatorBuy: string): Launch => ({ mint, creator, creatorBuy, slot: 1, blockTime: 1 });

describe("finalizeChainCohort", () => {
  it("drops quote mints, scores the rest and splits survival by creator status", async () => {
    const rpc = {
      getBlock: async () => null,
      tokenBalance: async (owner: string) => (owner.startsWith("seller") ? "0" : "100"),
    };
    const launches = [
      l("live1", "holder1", "100"),
      l("dead1", "seller1", "100"),
      l("dead2", "seller2", "100"),
      l("live2", "seller3", "100"),
      l(WSOL, "x", "0"),
    ];
    const out = await finalizeChainCohort({ client, rpc, launches, launchDate: "2026-11-07", ageDays: 30, rule: DEFAULT_RULE, now: 0 });

    expect(out.launches.map((x) => x.mint)).not.toContain(WSOL);
    expect(out.result.survival).toMatchObject({ alive: 2, total: 4 });
    expect(out.result.source).toBe("chain");
    expect(out.creatorSplit.holds).toMatchObject({ alive: 1, total: 1 });
    expect(out.creatorSplit["sold-all"]).toMatchObject({ alive: 1, total: 3 });
  });
});
