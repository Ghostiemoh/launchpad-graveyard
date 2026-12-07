/**
 * Re-scores an existing chain cohort file: drops quote mints, recovers
 * missing creators from the launch blocks, re-scores tokens and splits
 * survival by creator behaviour.
 *
 * Usage: LAUNCH_DATE=2026-11-07 npm run finalize-chain
 * Env: COINGECKO_API_KEY (required), RPC_URL, RPC_PER_MINUTE
 */
import { readFile } from "node:fs/promises";
import { createRpc, PUMP_PROGRAM, revalidateLaunches, type Launch } from "../src/lib/chain";
import { finalizeChainCohort } from "../src/lib/chainCohort";
import { createClient } from "../src/lib/client";
import { cohortAgeDays } from "../src/lib/registry";
import { DEFAULT_RULE } from "../src/lib/survival";
import { writeChainCohort } from "./chain-output";

async function main() {
  const date = process.env.LAUNCH_DATE;
  if (!date) throw new Error("Set LAUNCH_DATE=YYYY-MM-DD");
  const file = `data/chain/pump-fun-${date}.json`;
  const saved = JSON.parse(await readFile(file, "utf8")) as { launches: Launch[]; blocksRead?: number; blocksSkipped?: number };

  const client = createClient({ apiKey: process.env.COINGECKO_API_KEY ?? "" });
  const rpc = createRpc(process.env.RPC_URL || "https://api.mainnet-beta.solana.com", {
    perMinute: Number(process.env.RPC_PER_MINUTE ?? 60),
  });

  // Re-check every saved launch with the current parser (e.g. after the bundled-buy fix).
  const launches = await revalidateLaunches(rpc, saved.launches, PUMP_PROGRAM);
  process.stdout.write(`revalidated: kept ${launches.length} of ${saved.launches.length} launches\n`);

  const cohort = await finalizeChainCohort({
    client,
    rpc,
    launches,
    launchDate: date,
    ageDays: cohortAgeDays(date, Math.floor(Date.now() / 1000)),
    rule: DEFAULT_RULE,
  });
  await writeChainCohort(cohort, { blocksRead: saved.blocksRead, blocksSkipped: saved.blocksSkipped });
}

main().catch((err: unknown) => {
  process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
