import { describe, expect, it } from "vitest";
import { classifyCreator, creatorStatuses, fillMissingCreators, splitByCreator } from "./creator";
import type { Launch, SolBlock } from "./chain";
import createTx from "./__fixtures__/pump-create-tx.json";
import { DEFAULT_RULE, type TokenSnapshot } from "./survival";

describe("classifyCreator", () => {
  it("labels a creator with no launch buy", () => {
    expect(classifyCreator("0", "500")).toBe("no-buy");
  });

  it("labels a creator who sold everything", () => {
    expect(classifyCreator("1000", "0")).toBe("sold-all");
  });

  it("labels a creator who sold part", () => {
    expect(classifyCreator("1000", "400")).toBe("sold-some");
  });

  it("labels a creator who still holds the launch buy or more", () => {
    expect(classifyCreator("1000", "1000")).toBe("holds");
    expect(classifyCreator("1000", "5000")).toBe("holds");
  });

  it("compares raw amounts beyond Number precision", () => {
    expect(classifyCreator("30435301918445123", "30435301918445122")).toBe("sold-some");
  });
});

const launch = (mint: string, creator: string | null, creatorBuy: string): Launch => ({
  mint,
  creator,
  creatorBuy,
  slot: 1,
  blockTime: 1,
});

describe("creatorStatuses", () => {
  it("looks up each creator's current balance of their own token", async () => {
    const asked: string[] = [];
    const rpc = {
      tokenBalance: async (owner: string, mint: string) => {
        asked.push(`${owner}:${mint}`);
        return owner === "dev1" ? "0" : "900";
      },
    };
    const s = await creatorStatuses(rpc, [launch("m1", "dev1", "500"), launch("m2", "dev2", "900"), launch("m3", "dev3", "0")]);
    expect(s.get("m1")).toBe("sold-all");
    expect(s.get("m2")).toBe("holds");
    expect(s.get("m3")).toBe("no-buy");
    expect(asked).toEqual(["dev1:m1", "dev2:m2"]); // no lookup needed when there was no buy
  });

  it("marks launches without a known creator as unknown", async () => {
    const rpc = { tokenBalance: async () => "1" };
    const s = await creatorStatuses(rpc, [launch("m1", null, "0")]);
    expect(s.get("m1")).toBe("unknown");
  });
});

describe("splitByCreator", () => {
  const tok = (address: string, trades24h: number): TokenSnapshot => ({
    address,
    totalReserveUsd: 5000,
    volume24hUsd: 2000,
    trades24h,
    graduated: false,
  });

  it("scores survival separately for each creator status", () => {
    const tokens = [tok("a", 50), tok("b", 0), tok("c", 0), tok("d", 50)];
    const status = new Map([
      ["a", "holds"],
      ["b", "sold-all"],
      ["c", "sold-all"],
      ["d", "sold-all"],
    ] as const);
    const split = splitByCreator(tokens, status, DEFAULT_RULE);
    expect(split.holds).toMatchObject({ alive: 1, total: 1 });
    expect(split["sold-all"]).toMatchObject({ alive: 1, total: 3 });
    expect(split["sold-some"]).toMatchObject({ total: 0, rate: null });
  });
});

describe("fillMissingCreators", () => {
  it("re-reads the launch block for launches saved before creators were tracked", async () => {
    const old = { mint: "BjQzRu63ngyPA8FrNkZLbBuimUopkbSiz3nLGbtEpump", slot: 478572178, blockTime: 1 } as Launch;
    const reads: number[] = [];
    const rpc = {
      getBlock: async (slot: number): Promise<SolBlock> => {
        reads.push(slot);
        return { blockTime: 1, transactions: [createTx] as SolBlock["transactions"] };
      },
    };
    const [filled] = await fillMissingCreators(rpc, [old]);
    expect(filled.creator).toBe("NMgfqcn6BoS1k6yZoYfureFGPChTdUAgJAQpuhzdLBZ");
    expect(filled.creatorBuy).toBe("30435301918445");
    expect(reads).toEqual([478572178]);
  });

  it("leaves launches that already have a creator alone", async () => {
    const rpc = { getBlock: async (): Promise<SolBlock | null> => { throw new Error("should not read"); } };
    const l = launch("m", "dev", "5");
    expect(await fillMissingCreators(rpc, [l])).toEqual([l]);
  });
});
