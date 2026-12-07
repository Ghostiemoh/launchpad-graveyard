import { buildBoard } from "@/lib/board";
import { createClient } from "@/lib/client";
import { LAUNCHPADS } from "@/lib/launchpads";
import { loadSiteData } from "@/lib/load";
import { isMint, parseTokenPools, tokenOdds, type TokenPoolsResponse } from "@/lib/odds";
import { DEFAULT_RULE, isAlive } from "@/lib/survival";

const DAY_MS = 86_400_000;
// Same answer for 5 minutes per token at the CDN, so repeat lookups don't spend API calls.
const CACHE = { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" };

const fail = (status: number, error: string) => Response.json({ error }, { status });

export async function GET(request: Request) {
  const mint = new URL(request.url).searchParams.get("mint")?.trim() ?? "";
  if (!isMint(mint)) return fail(400, "That doesn't look like a Solana token address.");

  const apiKey = process.env.COINGECKO_API_KEY;
  if (!apiKey) return fail(503, "Lookup is not configured on this server.");

  let res: TokenPoolsResponse;
  try {
    // Few retries: a person is waiting on this.
    const client = createClient({ apiKey, maxRetries: 1 });
    res = await client.get<TokenPoolsResponse>(`/onchain/networks/solana/tokens/${mint}/pools`, {
      include: "dex,base_token",
    });
  } catch (err) {
    const notFound = err instanceof Error && /\b404\b/.test(err.message);
    return notFound ? fail(404, "CoinGecko has no pools for this token.") : fail(502, "CoinGecko didn't answer. Try again in a minute.");
  }

  const token = parseTokenPools(mint, res);
  const launchedMs = token.launchedAt ? Date.parse(token.launchedAt) : NaN;
  const ageDays = Number.isFinite(launchedMs) ? (Date.now() - launchedMs) / DAY_MS : null;
  const alive = isAlive(token.snapshot, DEFAULT_RULE);
  const launchpadName = LAUNCHPADS.find((l) => l.id === token.launchpad)?.name ?? null;

  const { cohorts } = await loadSiteData();
  const row = buildBoard(cohorts).rows.find((r) => r.launchpad === token.launchpad) ?? null;
  const odds = row && ageDays !== null ? tokenOdds({ ageDays, alive }, row) : null;

  return Response.json(
    {
      token: { ...token, launchpadName, ageDays, alive },
      rule: DEFAULT_RULE,
      tracked: row !== null,
      odds,
    },
    { headers: CACHE },
  );
}
