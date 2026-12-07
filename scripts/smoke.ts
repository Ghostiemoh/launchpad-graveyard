/**
 * Keyless smoke test against GeckoTerminal's public API (same onchain data
 * as CoinGecko). Pulls recent launchpad pools, scores their tokens with the
 * real parser and rule, and writes to the OS temp dir only. This output is a
 * pipeline check, not a survival result, and never goes into data/.
 */
import { writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chunk } from "../src/lib/collect";
import { LAUNCHPADS } from "../src/lib/launchpads";
import { createLimiter } from "../src/lib/limiter";
import { parseTokenMulti, type TokenMultiResponse } from "../src/lib/parse";
import { DEFAULT_RULE, survivalRate } from "../src/lib/survival";

const BASE = "https://api.geckoterminal.com/api/v2";
// The public API's real limit is below its documented 30/min, so go slow.
const acquire = createLimiter({ perMinute: 10 });
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

async function get<T>(path: string): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    await acquire();
    const res = await fetch(`${BASE}${path}`, { headers: { accept: "application/json" } });
    if (res.ok) return (await res.json()) as T;
    if (res.status !== 429 || attempt >= 4) {
      throw new Error(`GeckoTerminal ${res.status} on ${path.split("?")[0].slice(0, 80)}`);
    }
    await sleep(15_000 * (attempt + 1));
  }
}

interface PoolList {
  data: Array<{ relationships: { base_token: { data: { id: string } }; dex: { data: { id: string } } } }>;
}

async function main() {
  const ids = new Set<string>(LAUNCHPADS.map((l) => l.id));
  const byPad = new Map<string, Set<string>>();

  for (let page = 1; page <= 3; page++) {
    const res = await get<PoolList>(`/networks/solana/new_pools?page=${page}`);
    for (const p of res.data) {
      const dex = p.relationships.dex.data.id;
      if (!ids.has(dex)) continue;
      const mint = p.relationships.base_token.data.id.replace(/^solana_/, "");
      if (!byPad.has(dex)) byPad.set(dex, new Set());
      byPad.get(dex)!.add(mint);
    }
  }

  const report: Record<string, unknown> = {};
  for (const [dex, mints] of byPad) {
    const tokens = [];
    for (const batch of chunk([...mints], 30)) {
      const res = await get<TokenMultiResponse>(`/networks/solana/tokens/multi/${batch.join(",")}?include=top_pools`);
      tokens.push(...parseTokenMulti(res));
    }
    const s = survivalRate(tokens, DEFAULT_RULE);
    report[dex] = { sampled: tokens.length, alive: s.alive, example: tokens[0] };
    process.stdout.write(`${dex}: ${tokens.length} tokens parsed, ${s.alive} pass the rule right now\n`);
  }

  const out = join(tmpdir(), "launchpad-smoke.json");
  await writeFile(out, JSON.stringify(report, null, 2));
  process.stdout.write(`wrote ${out}\n`);
}

main().catch((err: unknown) => {
  process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
