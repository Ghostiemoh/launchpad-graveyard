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
import { buildResult, scoreTokens, summarize } from "../src/lib/collect";
import { DEFAULT_RULE } from "../src/lib/survival";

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

  const tokens = await scoreTokens(client, sample.launches.map((l) => l.mint));
  const day = new Date(dayStart * 1000).toISOString().slice(0, 10);
  const result = buildResult({
    launchpad: "pump-fun",
    launchDate: day,
    ageDays,
    source: "chain",
    rule: DEFAULT_RULE,
    tokens,
  });
  const graduated = result.graduation.count;

  const s = result.survival;
  const pct = (v: number | null) => (v === null ? "n/a" : `${(v * 100).toFixed(1)}%`);
  log(`pump-fun d${ageDays} (chain): ${s.alive}/${s.total} alive (${pct(s.rate)}, 95% CI ${pct(s.low)}..${pct(s.high)})`);
  log(`graduated ${graduated}`);

  await mkdir("data/chain", { recursive: true });
  await writeFile(`data/chain/pump-fun-${day}.json`, JSON.stringify({ ...result, blocksRead: sample.blocksRead, blocksSkipped: sample.blocksSkipped, launches: sample.launches }));
  await appendFile("data/history.jsonl", JSON.stringify(summarize(result)) + "\n");
}

main().catch((err: unknown) => {
  process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
