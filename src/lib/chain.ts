/**
 * Samples token launches straight from Solana blocks. This is the unbiased
 * denominator for old cohorts: CoinGecko's megafilter stops listing dead
 * pools after about a week, but the chain keeps every launch.
 */
import { createLimiter } from "./limiter";
import { parseHoldings, type Holding } from "./wallet";

export const PUMP_PROGRAM = "6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P";

const CREATE_LOGS = new Set(["Program log: Instruction: Create", "Program log: Instruction: CreateV2"]);

/** pump.fun mints exactly 1,000,000,000 tokens at 6 decimals on launch. */
export const PUMP_LAUNCH_SUPPLY = BigInt("1000000000000000");

const LAUNCH_SUPPLY: Record<string, bigint> = { [PUMP_PROGRAM]: PUMP_LAUNCH_SUPPLY };

interface TokenBalance {
  mint: string;
  owner?: string;
  uiTokenAmount?: { amount: string };
}

/** Quote mints a launch transaction can open accounts for; never the launched token. */
export const QUOTE_MINTS = new Set([
  "So11111111111111111111111111111111111111112", // wSOL
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", // USDC
  "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", // USDT
  "USD1ttGY1N17NEEHLmELoaybftRBUSErhqYiQzvEmuB", // USD1
]);

type AccountKey = string | { pubkey: string };

export interface SolTx {
  transaction?: { message?: { accountKeys?: AccountKey[] } };
  meta: {
    err: unknown;
    logMessages?: string[] | null;
    preTokenBalances?: TokenBalance[] | null;
    postTokenBalances?: TokenBalance[] | null;
  } | null;
}

export interface SolBlock {
  blockTime: number | null;
  transactions: SolTx[];
}

const INVOKE = /^Program (\S+) invoke \[\d+\]$/;
const EXIT = /^Program (\S+) (success|failed)/;

/** True when `program` itself logged a create instruction (tracks the CPI stack). */
function programCreated(logs: string[], program: string): boolean {
  const stack: string[] = [];
  for (const line of logs) {
    const inv = INVOKE.exec(line);
    if (inv) {
      stack.push(inv[1]);
      continue;
    }
    if (EXIT.test(line)) {
      stack.pop();
      continue;
    }
    if (CREATE_LOGS.has(line) && stack[stack.length - 1] === program) return true;
  }
  return false;
}

export interface LaunchFound {
  mint: string;
  /** Fee payer of the create transaction. */
  creator: string | null;
  /** Raw token amount the creator held right after launch ("0" if no launch buy). */
  creatorBuy: string;
}

const keyOf = (k: AccountKey | undefined) => (typeof k === "string" ? k : (k?.pubkey ?? null));

/**
 * Launches created by `program` in this block. The launched mint is the
 * non-quote mint that has a balance after the transaction but none before.
 */
export function findLaunches(block: SolBlock, program: string): LaunchFound[] {
  const out = new Map<string, LaunchFound>();
  for (const tx of block.transactions) {
    const meta = tx.meta;
    if (!meta || meta.err) continue;
    if (!programCreated(meta.logMessages ?? [], program)) continue;

    const creator = keyOf(tx.transaction?.message?.accountKeys?.[0]);
    const before = new Set((meta.preTokenBalances ?? []).map((b) => b.mint));
    const post = meta.postTokenBalances ?? [];
    const minted = new Map<string, bigint>();
    for (const b of post) minted.set(b.mint, (minted.get(b.mint) ?? BigInt(0)) + BigInt(b.uiTokenAmount?.amount ?? "0"));
    const supply = LAUNCH_SUPPLY[program];
    for (const b of post) {
      if (before.has(b.mint) || QUOTE_MINTS.has(b.mint) || out.has(b.mint)) continue;
      // A launch mints its whole fixed supply in this transaction (CreateV2 even shows it twice:
      // a full-supply account plus the curve after the creator's buy). An existing token bought
      // in the same bundle (e.g. PUMP) shows up as a "new" balance but comes nowhere near it.
      if (supply !== undefined && (minted.get(b.mint) ?? BigInt(0)) < supply) continue;
      const buy = post
        .filter((x) => x.mint === b.mint && creator !== null && x.owner === creator)
        .reduce((sum, x) => sum + BigInt(x.uiTokenAmount?.amount ?? "0"), BigInt(0));
      out.set(b.mint, { mint: b.mint, creator, creatorBuy: buy.toString() });
    }
  }
  return [...out.values()];
}

/**
 * Re-checks saved launches against their blocks with the current parser, so a
 * detection fix can be applied to data sampled before it. One block read per slot.
 */
export async function revalidateLaunches<L extends { mint: string; slot: number }>(
  rpc: Pick<Rpc, "getBlock">,
  launches: L[],
  program: string,
): Promise<Array<L & LaunchFound>> {
  const slots = [...new Set(launches.map((l) => l.slot))];
  const found = new Map<string, LaunchFound>();
  for (const slot of slots) {
    const b = await rpc.getBlock(slot);
    if (b) for (const f of findLaunches(b, program)) found.set(f.mint, f);
  }
  return launches.filter((l) => found.has(l.mint)).map((l) => ({ ...l, ...found.get(l.mint)! }));
}

/** n evenly spaced, unique slots in [from, to). */
export function sampleSlots(from: number, to: number, n: number): number[] {
  const span = to - from;
  const count = Math.min(n, span);
  const out = new Set<number>();
  for (let i = 0; i < count; i++) out.add(from + Math.floor((i * span) / count));
  return [...out];
}

export interface Rpc {
  getSlot(): Promise<number>;
  getBlockTime(slot: number): Promise<number | null>;
  getBlock(slot: number): Promise<SolBlock | null>;
}

/** Nearest produced slot at or after `slot` (skipped slots have no time). */
async function timeNear(rpc: Rpc, slot: number, dir: 1 | -1 = 1): Promise<{ slot: number; time: number }> {
  for (let i = 0; i < 50; i++) {
    const s = slot + i * dir;
    const t = await rpc.getBlockTime(s);
    if (t !== null) return { slot: s, time: t };
  }
  throw new Error(`No block time found near slot ${slot}`);
}

/** Finds a slot whose block time is within ~30s of `target` (unix seconds), by secant search. */
export async function slotForTime(rpc: Rpc, target: number): Promise<number> {
  let a = await timeNear(rpc, (await rpc.getSlot()) - 100, -1);
  let b = await timeNear(rpc, Math.max(0, a.slot - Math.round((a.time - target) / 0.4)));
  for (let i = 0; i < 8 && Math.abs(b.time - target) > 30; i++) {
    const slotsPerSec = (b.slot - a.slot) / (b.time - a.time || 1);
    const next = Math.max(0, Math.round(b.slot + (target - b.time) * slotsPerSec));
    a = b;
    b = await timeNear(rpc, next);
  }
  return b.slot;
}

export interface Launch extends LaunchFound {
  slot: number;
  blockTime: number | null;
}

export interface SampleState {
  doneSlots: number[];
  launches: Launch[];
  blocksRead: number;
  blocksSkipped: number;
}

export interface SampleOptions {
  fromSlot: number;
  toSlot: number;
  blocks: number;
  program: string;
  onBlock?: (done: number, total: number) => void;
  /** Progress saved by an earlier, interrupted run. */
  resume?: SampleState;
  checkpointEvery?: number;
  onCheckpoint?: (state: SampleState) => void | Promise<void>;
}

export async function sampleLaunches(rpc: Rpc, o: SampleOptions): Promise<SampleState> {
  const slots = sampleSlots(o.fromSlot, o.toSlot, o.blocks);
  const state: SampleState = {
    doneSlots: [...(o.resume?.doneSlots ?? [])],
    launches: [...(o.resume?.launches ?? [])],
    blocksRead: o.resume?.blocksRead ?? 0,
    blocksSkipped: o.resume?.blocksSkipped ?? 0,
  };
  const done = new Set(state.doneSlots);
  const seen = new Set(state.launches.map((l) => l.mint));
  const every = o.checkpointEvery ?? 50;

  for (const slot of slots) {
    if (done.has(slot)) continue;
    const block = await rpc.getBlock(slot);
    if (!block) {
      state.blocksSkipped++;
    } else {
      state.blocksRead++;
      for (const found of findLaunches(block, o.program)) {
        if (seen.has(found.mint)) continue;
        seen.add(found.mint);
        state.launches.push({ ...found, slot, blockTime: block.blockTime });
      }
    }
    done.add(slot);
    state.doneSlots.push(slot);
    o.onBlock?.(state.doneSlots.length, slots.length);
    if (state.doneSlots.length % every === 0 || state.doneSlots.length === slots.length) {
      await o.onCheckpoint?.(state);
    }
  }
  return state;
}

interface RpcResponse {
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
}

export interface RpcOptions {
  perMinute?: number;
  maxRetries?: number;
  fetch?: (url: string, init: { method: string; headers: Record<string, string>; body: string }) => Promise<RpcResponse>;
  sleep?: (ms: number) => Promise<void>;
}

/** JSON-RPC client. Skipped or unavailable slots come back as null. Retries 429, 5xx and dropped connections. */
const TOKEN_PROGRAMS = ["TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"];

export interface FullRpc extends Rpc {
  tokenBalance(owner: string, mint: string): Promise<string>;
  /** Non-zero balances across classic SPL and Token-2022 accounts. */
  getHoldings(owner: string): Promise<Holding[]>;
}

export function createRpc(url: string, opts: RpcOptions = {}): FullRpc {
  const {
    perMinute = 100,
    maxRetries = 6,
    fetch: fetchFn = fetch as unknown as NonNullable<RpcOptions["fetch"]>,
    sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms)),
  } = opts;
  const acquire = createLimiter({ perMinute });
  const SKIPPED = new Set([-32004, -32007, -32009]);

  async function call<T>(method: string, params: unknown[]): Promise<T | null> {
    for (let attempt = 0; ; attempt++) {
      await acquire();
      let status: number;
      let body: { result?: T; error?: { code: number; message: string } } | undefined;
      try {
        const res = await fetchFn(url, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
        });
        status = res.status;
        // Read the body inside the try: big getBlock bodies can drop mid-read ("terminated").
        if (status !== 429 && status < 500) body = (await res.json()) as typeof body;
      } catch (err) {
        if (attempt >= maxRetries) throw err;
        await sleep(2_000 * 2 ** attempt);
        continue;
      }
      if (!body) {
        if (attempt >= maxRetries) throw new Error(`RPC ${status} on ${method}`);
        await sleep(2_000 * 2 ** attempt);
        continue;
      }
      if (body.error) {
        if (SKIPPED.has(body.error.code)) return null;
        throw new Error(`RPC ${method}: ${body.error.message}`);
      }
      return body.result ?? null;
    }
  }

  type TokenAccounts = { value: Array<{ account: { data: { parsed: { info: { tokenAmount: { amount: string } } } } } }> };

  return {
    getSlot: async () => (await call<number>("getSlot", [])) ?? 0,
    getBlockTime: (slot) => call<number>("getBlockTime", [slot]),
    getBlock: (slot) =>
      call<SolBlock>("getBlock", [
        slot,
        { maxSupportedTransactionVersion: 1, transactionDetails: "full", rewards: false },
      ]),
    tokenBalance: async (owner, mint) => {
      const res = await call<TokenAccounts>("getTokenAccountsByOwner", [owner, { mint }, { encoding: "jsonParsed" }]);
      const total = (res?.value ?? []).reduce(
        (sum, a) => sum + BigInt(a.account.data.parsed.info.tokenAmount.amount),
        BigInt(0),
      );
      return total.toString();
    },
    getHoldings: async (owner) => {
      const responses = [];
      for (const programId of TOKEN_PROGRAMS) {
        responses.push(
          (await call<Parameters<typeof parseHoldings>[0][number]>("getTokenAccountsByOwner", [
            owner,
            { programId },
            { encoding: "jsonParsed" },
          ])) ?? { value: [] },
        );
      }
      return parseHoldings(responses);
    },
  };
}
