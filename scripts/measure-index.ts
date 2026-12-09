/**
 * Measures how megafilter forgets dead pools and writes data/method.json:
 * pools still listed for one launch hour at each age, and the survival rate
 * a naive study would read off what is still listed.
 *
 * Usage: npm run measure-index   (about 1,000 API calls)
 * Env: COINGECKO_API_KEY (required)
 */
import { writeFile } from "node:fs/promises";
import { createClient } from "../src/lib/client";
import { measureIndexBias } from "../src/lib/indexBias";
import { DEFAULT_RULE } from "../src/lib/survival";

async function main() {
  const client = createClient({ apiKey: process.env.COINGECKO_API_KEY ?? "" });
  const result = await measureIndexBias({
    client,
    launchpads: ["pump-fun", "meteora-dbc", "raydium-launchlab", "letsbonk-fun"],
    naive: [
      { launchpad: "pump-fun", ageDays: 30, pagesPerHour: 20, sampled: false },
      { launchpad: "pump-fun", ageDays: 8, pagesPerHour: 3, sampled: true },
      { launchpad: "meteora-dbc", ageDays: 8, pagesPerHour: 20, sampled: false },
    ],
    rule: DEFAULT_RULE,
  });
  await writeFile("data/method.json", JSON.stringify(result, null, 2) + "\n");
  for (const [lp, pts] of Object.entries(result.listed)) {
    process.stdout.write(`${lp}: ${pts.map((p) => `d${p.ageDays}=${p.pools}`).join(" ")}\n`);
  }
  for (const n of result.naive) process.stdout.write(`naive ${n.launchpad} day ${n.ageDays}: ${n.alive}/${n.listed}\n`);
}

main().catch((e) => {
  process.stderr.write(`${e instanceof Error ? e.message : e}\n`);
  process.exit(1);
});
