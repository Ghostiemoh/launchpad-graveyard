import { buildBoard } from "@/lib/board";
import { createClient } from "@/lib/client";
import { loadSiteData, loadTransitions } from "@/lib/load";
import { isMint } from "@/lib/odds";
import { DEFAULT_RULE } from "@/lib/survival";
import { assessToken } from "@/lib/wallet";

// Same answer for 5 minutes per token at the CDN, so repeat lookups don't spend API calls.
const CACHE = { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" };

const fail = (status: number, error: string) => Response.json({ error }, { status });

export async function GET(request: Request) {
  const mint = new URL(request.url).searchParams.get("mint")?.trim() ?? "";
  if (!isMint(mint)) return fail(400, "That doesn't look like a Solana token address.");

  const apiKey = process.env.COINGECKO_API_KEY;
  if (!apiKey) return fail(503, "Lookup is not configured on this server.");

  const { cohorts } = await loadSiteData();
  const rows = buildBoard(cohorts).rows;

  try {
    // Few retries: a person is waiting on this.
    const token = await assessToken(createClient({ apiKey, maxRetries: 1 }), mint, rows, Date.now(), await loadTransitions());
    return Response.json(
      {
        token: { ...token, odds: undefined, tracked: undefined },
        rule: DEFAULT_RULE,
        tracked: token.tracked,
        odds: token.odds,
      },
      { headers: CACHE },
    );
  } catch (err) {
    const notFound = err instanceof Error && /\b404\b/.test(err.message);
    return notFound ? fail(404, "CoinGecko has no pools for this token.") : fail(502, "CoinGecko didn't answer. Try again in a minute.");
  }
}
