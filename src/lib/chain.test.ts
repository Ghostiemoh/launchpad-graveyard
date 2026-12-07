import { describe, expect, it } from "vitest";
import createTx from "./__fixtures__/pump-create-tx.json";
import buyTx from "./__fixtures__/pump-buy-tx.json";
import { findLaunches, PUMP_PROGRAM, sampleLaunches, sampleSlots, slotForTime, type Rpc, type SolBlock } from "./chain";

const CREATED_MINT = "8fTCxZN1Tc8C3YWSWoeYsPgt1mukY5XBM8KP6uhk8VHg";

const block = (txs: unknown[], blockTime = 1_796_639_942): SolBlock => ({ blockTime, transactions: txs as SolBlock["transactions"] });

describe("findLaunches", () => {
  it("finds the new mint in a real pump.fun CreateV2 transaction", () => {
    expect(findLaunches(block([createTx]), PUMP_PROGRAM)).toEqual([CREATED_MINT]);
  });

  it("does not require a vanity 'pump' suffix", () => {
    expect(CREATED_MINT.endsWith("pump")).toBe(false);
    expect(findLaunches(block([createTx]), PUMP_PROGRAM)).toHaveLength(1);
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
    expect(findLaunches(block([buyTx, createTx, createTx]), PUMP_PROGRAM)).toEqual([CREATED_MINT]);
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
    expect(r.launches).toEqual([{ mint: CREATED_MINT, slot: 1002, blockTime: 123 }]);
  });
});
