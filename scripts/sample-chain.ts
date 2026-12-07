/**
 * Day-N survival from an unbiased chain sample (pump.fun).
 * Picks blocks evenly across one UTC launch day, pulls launches out of them,
 * then scores those tokens through CoinGecko tokens/multi.
 *
 * Progress is saved every 50 blocks to data/chain/.progress-<date>-<blocks>.json,
 * so an interrupted run picks up where it stopped.
 *
 * Env: COINGECKO_API_KEY (required)
 *      LAUNCH_DATE (YYYY-MM-DD, UTC) or AGE_DAYS (default 30, counted back from today)
 *      BLOCKS (default 600)
 *      RPC_URL (default public mainnet RPC), RPC_PER_MINUTE (default 60)
 */
import { existsSync } from "node:fs";
import { appendFile, mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { PUMP_PROGRAM, createRpc, sampleLaunches, slotForTime, type SampleState } from "../src/lib/chain";
import { createClient } from "../src/lib/client";
import { buildResult, scoreTokens, summarize } from "../src/lib/collect";
import { cohortAgeDays } from "../src/lib/registry";
import { DEFAULT_RULE } from "../src/lib/survival";

const DAY = 86_400;
const log = (s: string) => process.stdout.write(`${s}\n`);

interface Progress extends SampleState {
  fromSlot: number;
  toSlot: number;
}

async function main() {
  const client = createClient({ apiKey: process.env.COINGECKO_API_KEY ?? "" });
  const blocks = Number(process.env.BLOCKS ?? 600);
  const rpcUrl = process.env.RPC_URL || "https://api.mainnet-beta.solana.com";
  const rpc = createRpc(rpcUrl, { perMinute: Number(process.env.RPC_PER_MINUTE ?? 60) });

  const now = Math.floor(Date.now() / 1000);
  const today = Math.floor(now / DAY) * DAY;
  const date =
    process.env.LAUNCH_DATE ||
    new Date((today - Number(process.env.AGE_DAYS ?? 30) * DAY) * 1000).toISOString().slice(0, 10);
  const dayStart = Date.parse(`${date}T00:00:00Z`) / 1000;
  const ageDays = cohortAgeDays(date, now);

  await mkdir("data/chain", { recursive: true });
  const progressFile = `data/chain/.progress-${date}-${blocks}.json`;
  const prior: Progress | undefined = existsSync(progressFile)
    ? (JSON.parse(await readFile(progressFile, "utf8")) as Progress)
    : undefined;

  const fromSlot = prior?.fromSlot ?? (await slotForTime(rpc, dayStart));
  const toSlot = prior?.toSlot ?? (await slotForTime(rpc, dayStart + DAY));
  log(`launch day ${date} (d${ageDays}), slots ${fromSlot}..${toSlot}, sampling ${blocks} blocks`);
  if (prior) log(`resuming: ${prior.doneSlots.length} blocks already read`);

  const sample = await sampleLaunches(rpc, {
    fromSlot,
    toSlot,
    blocks,
    program: PUMP_PROGRAM,
    resume: prior,
    onCheckpoint: async (s) => {
      await writeFile(progressFile, JSON.stringify({ ...s, fromSlot, toSlot }));
      log(`  blocks ${s.doneSlots.length}/${blocks}, ${s.launches.length} launches so far`);
    },
  });
  log(`read ${sample.blocksRead} blocks (${sample.blocksSkipped} skipped), found ${sample.launches.length} launches`);

  const tokens = await scoreTokens(client, sample.launches.map((l) => l.mint));
  const result = buildResult({ launchpad: "pump-fun", launchDate: date, ageDays, source: "chain", rule: DEFAULT_RULE, tokens });

  const s = result.survival;
  const pct = (v: number | null) => (v === null ? "n/a" : `${(v * 100).toFixed(1)}%`);
  log(`pump-fun ${date} d${ageDays} (chain): ${s.alive}/${s.total} alive (${pct(s.rate)}, 95% CI ${pct(s.low)}..${pct(s.high)})`);
  log(`graduated ${result.graduation.count}`);

  await writeFile(
    `data/chain/pump-fun-${date}.json`,
    JSON.stringify({ ...result, blocksRead: sample.blocksRead, blocksSkipped: sample.blocksSkipped, launches: sample.launches }),
  );
  await appendFile("data/history.jsonl", JSON.stringify(summarize(result)) + "\n");
  await unlink(progressFile);
}

main().catch((err: unknown) => {
  process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
