import { describe, expect, it } from "vitest";
import createTx from "./__fixtures__/pump-create-tx.json";
import buyTx from "./__fixtures__/pump-buy-tx.json";
import { createRpc, findLaunches, PUMP_LAUNCH_SUPPLY, PUMP_PROGRAM, revalidateLaunches, sampleLaunches, sampleSlots, slotForTime, type Rpc, type SolBlock } from "./chain";

// Real pump.fun CreateV2 with a creator buy (slot 478572178).
const CREATED_MINT = "BjQzRu63ngyPA8FrNkZLbBuimUopkbSiz3nLGbtEpump";
const CREATOR = "NMgfqcn6BoS1k6yZoYfureFGPChTdUAgJAQpuhzdLBZ";
const CREATOR_BUY = "30435301918445";
const LAUNCH = { mint: CREATED_MINT, creator: CREATOR, creatorBuy: CREATOR_BUY };

const block = (txs: unknown[], blockTime = 1_796_639_942): SolBlock => ({ blockTime, transactions: txs as SolBlock["transactions"] });

describe("findLaunches", () => {
  it("finds the new mint, its creator and the creator's launch buy", () => {
    expect(findLaunches(block([createTx]), PUMP_PROGRAM)).toEqual([LAUNCH]);
  });

  it("ignores an existing token bought in the same bundled create transaction", () => {
    // Real 7 Nov case: create bundles that also bought established tokens (e.g. PUMP) were
    // counted as launches, showing up as "survivors" with millions in liquidity.
    const bundled = JSON.parse(JSON.stringify(createTx));
    bundled.meta.postTokenBalances.push({
      accountIndex: 30,
      mint: "pumpCmXqMfrsAkQ5r49WcJnRayYRqmXz6ae8H7H9Dfn",
      owner: CREATOR,
      uiTokenAmount: { amount: "5000000000", decimals: 6 },
    });
    expect(findLaunches(block([bundled]), PUMP_PROGRAM)).toEqual([LAUNCH]);
  });

  it("requires the full launch supply to be minted in the transaction", () => {
    expect(PUMP_LAUNCH_SUPPLY).toBe(BigInt("1000000000000000"));
    const partial = JSON.parse(JSON.stringify(createTx));
    partial.meta.postTokenBalances = partial.meta.postTokenBalances.filter((b: { owner: string }) => b.owner === CREATOR);
    expect(findLaunches(block([partial]), PUMP_PROGRAM)).toEqual([]);
  });

  it("never reports wrapped SOL opened in the same transaction as a launch", () => {
    const mints = findLaunches(block([createTx]), PUMP_PROGRAM).map((l) => l.mint);
    expect(createTx.meta.postTokenBalances.some((b) => b.mint.startsWith("So1111"))).toBe(true);
    expect(mints).not.toContain("So11111111111111111111111111111111111111112");
  });

  it("does not require a vanity 'pump' suffix", () => {
    const plain = JSON.parse(JSON.stringify(createTx).replaceAll(CREATED_MINT, "8fTCxZN1Tc8C3YWSWoeYsPgt1mukY5XBM8KP6uhk8VHg"));
    expect(findLaunches(block([plain]), PUMP_PROGRAM).map((l) => l.mint)).toEqual(["8fTCxZN1Tc8C3YWSWoeYsPgt1mukY5XBM8KP6uhk8VHg"]);
  });

  it("reports a zero creator buy when the creator got no tokens", () => {
    const noBuy = JSON.parse(JSON.stringify(createTx));
    noBuy.meta.postTokenBalances = noBuy.meta.postTokenBalances.filter((b: { owner: string }) => b.owner !== CREATOR);
    expect(findLaunches(block([noBuy]), PUMP_PROGRAM)[0]).toEqual({ ...LAUNCH, creatorBuy: "0" });
  });

  it("reads the creator from jsonParsed-style account keys too", () => {
    const parsed = JSON.parse(JSON.stringify(createTx));
    parsed.transaction.message.accountKeys = parsed.transaction.message.accountKeys.map((k: string) => ({ pubkey: k, signer: true }));
    expect(findLaunches(block([parsed]), PUMP_PROGRAM)[0].creator).toBe(CREATOR);
  });

  it("ignores a buy on an existing token", () => {
    expect(findLaunches(block([buyTx]), PUMP_PROGRAM)).toEqual([]);
  });

  it("ignores failed transactions", () => {
    const failed = { meta: { ...createTx.meta, err: { InstructionError: [2, "Custom"] } } };
    expect(findLaunches(block([failed]), PUMP_PROGRAM)).toEqual([]);
  });

  it("only counts a create logged by the launchpad program itself", () => {
    const other = {
      meta: {
        ...createTx.meta,
        logMessages: createTx.meta.logMessages.map((l: string) => l.replaceAll(PUMP_PROGRAM, "SomeOtherProgram1111111111111111111111111111")),
      },
    };
    expect(findLaunches(block([other]), PUMP_PROGRAM)).toEqual([]);
  });

  it("handles a block with several transactions and dedupes", () => {
    expect(findLaunches(block([buyTx, createTx, createTx]), PUMP_PROGRAM)).toEqual([LAUNCH]);
  });
});

describe("sampleSlots", () => {
  it("spreads n slots evenly across [from, to)", () => {
    expect(sampleSlots(1000, 2000, 4)).toEqual([1000, 1250, 1500, 1750]);
  });

  it("never returns duplicates when n exceeds the range", () => {
    expect(sampleSlots(10, 13, 10)).toEqual([10, 11, 12]);
  });
});

/** Fake chain: slot s has time BASE + s * SPEED seconds; every 7th slot is skipped. */
const BASE = 1_700_000_000;
const SPEED = 0.213;
function fakeRpc(blocks: Record<number, SolBlock> = {}): Rpc & { calls: number } {
  const tip = 478_556_016;
  const r = {
    calls: 0,
    getSlot: async () => tip,
    getBlockTime: async (s: number) => {
      r.calls++;
      return s % 7 === 0 || s > tip ? null : Math.floor(BASE + s * SPEED);
    },
    getBlock: async (s: number) => {
      r.calls++;
      if (s % 7 === 0) return null;
      return blocks[s] ?? block([], Math.floor(BASE + s * SPEED));
    },
  };
  return r;
}

describe("slotForTime", () => {
  it("lands within a minute of the target time", async () => {
    const rpc = fakeRpc();
    const target = Math.floor(BASE + 470_000_000 * SPEED);
    const slot = await slotForTime(rpc, target);
    const t = BASE + slot * SPEED;
    expect(Math.abs(t - target)).toBeLessThan(60);
  });

  it("uses only a handful of RPC calls", async () => {
    const rpc = fakeRpc();
    await slotForTime(rpc, Math.floor(BASE + 400_000_000 * SPEED));
    expect(rpc.calls).toBeLessThan(25);
  });
});

describe("sampleLaunches", () => {
  it("reads sampled blocks, skips missing ones and tags each launch", async () => {
    const rpc = fakeRpc({ 1002: block([createTx], 123) });
    const r = await sampleLaunches(rpc, { fromSlot: 1000, toSlot: 1008, blocks: 8, program: PUMP_PROGRAM });
    // slots 1000..1007; 1001 is skipped by the fake chain (1001 = 7 * 143)
    expect(r.blocksRead).toBe(7);
    expect(r.blocksSkipped).toBe(1);
    expect(r.launches).toEqual([{ ...LAUNCH, slot: 1002, blockTime: 123 }]);
  });
});

describe("revalidateLaunches", () => {
  it("keeps only launches the current parser confirms in their block, one read per slot", async () => {
    const rpc = fakeRpc({ 1002: block([createTx], 123) });
    const saved = [
      { ...LAUNCH, slot: 1002, blockTime: 123 },
      { mint: "pumpCmXqMfrsAkQ5r49WcJnRayYRqmXz6ae8H7H9Dfn", creator: "x", creatorBuy: "0", slot: 1002, blockTime: 123 },
    ];
    const kept = await revalidateLaunches(rpc, saved, PUMP_PROGRAM);
    expect(kept).toEqual([{ ...LAUNCH, slot: 1002, blockTime: 123 }]);
    expect(rpc.calls).toBe(1);
  });
});

describe("sampleLaunches checkpointing", () => {
  it("reports progress so a crash can resume", async () => {
    const rpc = fakeRpc({ 1002: block([createTx], 123) });
    const states: number[] = [];
    await sampleLaunches(rpc, {
      fromSlot: 1000,
      toSlot: 1008,
      blocks: 8,
      program: PUMP_PROGRAM,
      checkpointEvery: 3,
      onCheckpoint: (s) => {
        states.push(s.doneSlots.length);
      },
    });
    expect(states).toEqual([3, 6, 8]);
  });

  it("skips slots already done and keeps their launches", async () => {
    const rpc = fakeRpc();
    const prior = { doneSlots: [1000, 1001, 1002], launches: [{ mint: "Prev", creator: "C", creatorBuy: "1", slot: 1002, blockTime: 1 }], blocksRead: 2, blocksSkipped: 1 };
    const r = await sampleLaunches(rpc, { fromSlot: 1000, toSlot: 1008, blocks: 8, program: PUMP_PROGRAM, resume: prior });
    expect(rpc.calls).toBe(5); // only 1003..1007 fetched
    expect(r.launches).toEqual(prior.launches);
    expect(r.blocksRead + r.blocksSkipped).toBe(8);
  });
});

describe("createRpc", () => {
  const ok = (result: unknown) => ({ ok: true, status: 200, json: async () => ({ result }) });

  it("retries when the connection drops", async () => {
    let n = 0;
    const flaky = async () => {
      n++;
      if (n < 3) throw new TypeError("fetch failed");
      return ok(42);
    };
    const rpc = createRpc("http://rpc", { fetch: flaky, sleep: async () => {}, perMinute: 1_000 });
    await expect(rpc.getSlot()).resolves.toBe(42);
    expect(n).toBe(3);
  });

  it("retries when the body read is cut off (terminated)", async () => {
    let n = 0;
    const cut = async () => {
      n++;
      return {
        ok: true,
        status: 200,
        json: async () => {
          if (n < 2) throw new TypeError("terminated");
          return { result: 7 };
        },
      };
    };
    const rpc = createRpc("http://rpc", { fetch: cut, sleep: async () => {}, perMinute: 1_000 });
    await expect(rpc.getSlot()).resolves.toBe(7);
    expect(n).toBe(2);
  });

  it("sums a wallet's raw balance of one mint across its token accounts", async () => {
    const sent: unknown[] = [];
    const accounts = async (_url: string, init: { body: string }) => {
      sent.push(JSON.parse(init.body));
      const acct = (amount: string) => ({ account: { data: { parsed: { info: { tokenAmount: { amount } } } } } });
      return { ok: true, status: 200, json: async () => ({ result: { value: [acct("30435301918445123"), acct("1")] } }) };
    };
    const rpc = createRpc("http://rpc", { fetch: accounts, sleep: async () => {}, perMinute: 1_000 });
    await expect(rpc.tokenBalance("Dev", "Mint")).resolves.toBe("30435301918445124");
    expect(sent[0]).toMatchObject({
      method: "getTokenAccountsByOwner",
      params: ["Dev", { mint: "Mint" }, { encoding: "jsonParsed" }],
    });
  });

  it("returns 0 when the wallet has no account for the mint", async () => {
    const none = async () => ({ ok: true, status: 200, json: async () => ({ result: { value: [] } }) });
    const rpc = createRpc("http://rpc", { fetch: none, sleep: async () => {}, perMinute: 1_000 });
    await expect(rpc.tokenBalance("Dev", "Mint")).resolves.toBe("0");
  });

  it("reads wallet holdings from both token programs", async () => {
    const programs: string[] = [];
    const accounts = async (_url: string, init: { body: string }) => {
      const body = JSON.parse(init.body);
      programs.push(body.params[1].programId);
      const mint = body.params[1].programId.startsWith("Tokenz") ? "T22" : "Classic";
      return {
        ok: true,
        status: 200,
        json: async () => ({
          result: { value: [{ account: { data: { parsed: { info: { mint, tokenAmount: { amount: "5", uiAmount: 5 } } } } } }] },
        }),
      };
    };
    const rpc = createRpc("http://rpc", { fetch: accounts, sleep: async () => {}, perMinute: 1_000 });
    await expect(rpc.getHoldings("Owner")).resolves.toEqual([
      { mint: "Classic", uiAmount: 5 },
      { mint: "T22", uiAmount: 5 },
    ]);
    expect(programs).toEqual(["TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"]);
  });

  it("returns null for skipped slots", async () => {
    const skipped = async () => ({ ok: true, status: 200, json: async () => ({ error: { code: -32007, message: "skipped" } }) });
    const rpc = createRpc("http://rpc", { fetch: skipped, sleep: async () => {}, perMinute: 1_000 });
    await expect(rpc.getBlock(5)).resolves.toBeNull();
  });

  it("gives up after repeated dropped connections", async () => {
    const dead = async (): Promise<never> => {
      throw new TypeError("fetch failed");
    };
    const rpc = createRpc("http://rpc", { fetch: dead, sleep: async () => {}, perMinute: 1_000, maxRetries: 2 });
    await expect(rpc.getSlot()).rejects.toThrow(/fetch failed/);
  });
});
