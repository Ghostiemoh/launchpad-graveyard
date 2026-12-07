/**
 * Day-N survival from an unbiased chain sample (pump.fun).
 * Picks blocks evenly across the launch day N days ago, pulls launches out
 * of them, then scores those tokens through CoinGecko tokens/multi.
 *
 * Env: COINGECKO_API_KEY (required)
 *      AGE_DAYS (default 30), BLOCKS (default 600)
 *      RPC_URL (default public mainnet RPC), RPC_PER_MINUTE (default 60)
 */
import { appendFile, mkdir, writeFile } from "node:fs/promises";
import { PUMP_PROGRAM, createRpc, sampleLaunches, slotForTime } from "../src/lib/chain";
import { createClient } from "../src/lib/client";
import { chunk, summarize, type CohortResult } from "../src/lib/collect";
import { parseTokenMulti, type TokenMultiResponse } from "../src/lib/parse";
import { DEFAULT_RULE, survivalRate, type TokenSnapshot } from "../src/lib/survival";

const DAY = 86_400;

async function main() {
  const client = createClient({ apiKey: process.env.COINGECKO_API_KEY ?? "" });
  const ageDays = Number(process.env.AGE_DAYS ?? 30);
  const blocks = Number(process.env.BLOCKS ?? 600);
  const rpcUrl = process.env.RPC_URL || "https://api.mainnet-beta.solana.com";
  const rpc = createRpc(rpcUrl, Number(process.env.RPC_PER_MINUTE ?? 60));

  const now = Math.floor(Date.now() / 1000);
  const dayEnd = now - ageDays * DAY;
  const dayStart = dayEnd - DAY;
  const fromSlot = await slotForTime(rpc, dayStart);
  const toSlot = await slotForTime(rpc, dayEnd);
  const log = (s: string) => process.stdout.write(`${s}\n`);
  log(`launch day ${new Date(dayStart * 1000).toISOString()} .. ${new Date(dayEnd * 1000).toISOString()}`);
  log(`slots ${fromSlot}..${toSlot}, sampling ${blocks} blocks`);

  const sample = await sampleLaunches(rpc, {
    fromSlot,
    toSlot,
    blocks,
    program: PUMP_PROGRAM,
    onBlock: (done, total) => {
      if (done % 50 === 0 || done === total) log(`  blocks ${done}/${total}`);
    },
  });
  log(`read ${sample.blocksRead} blocks (${sample.blocksSkipped} skipped), found ${sample.launches.length} launches`);

  const tokens: TokenSnapshot[] = [];
  for (const batch of chunk(sample.launches.map((l) => l.mint), 30)) {
    const res = (await client.get(`/onchain/networks/solana/tokens/multi/${batch.join(",")}`, {
      include: "top_pools",
    })) as TokenMultiResponse;
    tokens.push(...parseTokenMulti(res));
  }
  // Launches CoinGecko doesn't know about never traded: count them as dead, not missing.
  const known = new Set(tokens.map((t) => t.address));
  for (const l of sample.launches) {
    if (!known.has(l.mint)) {
      tokens.push({ address: l.mint, totalReserveUsd: 0, volume24hUsd: 0, trades24h: 0, graduated: false });
    }
  }

  const graduated = tokens.filter((t) => t.graduated).length;
  const result: CohortResult & { source: string; untracked: number; blocksRead: number } = {
    launchpad: "pump-fun",
    ageDays,
    collectedAt: new Date().toISOString(),
    rule: DEFAULT_RULE,
    survival: survivalRate(tokens, DEFAULT_RULE),
    graduation: { count: graduated, rate: tokens.length ? graduated / tokens.length : null },
    tokens,
    source: "chain",
    untracked: sample.launches.length - known.size,
    blocksRead: sample.blocksRead,
  };

  const s = result.survival;
  const pct = (v: number | null) => (v === null ? "n/a" : `${(v * 100).toFixed(1)}%`);
  log(`pump-fun d${ageDays} (chain): ${s.alive}/${s.total} alive (${pct(s.rate)}, 95% CI ${pct(s.low)}..${pct(s.high)})`);
  log(`graduated ${graduated}, unknown to CoinGecko ${result.untracked}`);

  await mkdir("data/chain", { recursive: true });
  const day = new Date(dayStart * 1000).toISOString().slice(0, 10);
  await writeFile(`data/chain/pump-fun-${day}.json`, JSON.stringify({ ...result, launches: sample.launches }));
  await appendFile("data/history.jsonl", JSON.stringify(summarize(result)) + "\n");
}

main().catch((err: unknown) => {
  process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
