import { buildBoard } from "@/lib/board";
import { createRpc } from "@/lib/chain";
import { createClient } from "@/lib/client";
import { loadSiteData, loadTransitions } from "@/lib/load";
import { isMint } from "@/lib/odds";
import { DEFAULT_RULE } from "@/lib/survival";
import { assessWallet } from "@/lib/wallet";

const CACHE = { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" };
const fail = (status: number, error: string) => Response.json({ error }, { status });

/** Read-only: lists a wallet's launchpad tokens with live status and odds. Nothing is signed. */
export async function GET(request: Request) {
  const owner = new URL(request.url).searchParams.get("owner")?.trim() ?? "";
  if (!isMint(owner)) return fail(400, "That doesn't look like a Solana wallet address.");

  const apiKey = process.env.COINGECKO_API_KEY;
  if (!apiKey) return fail(503, "Wallet check is not configured on this server.");

  const rpc = createRpc(process.env.RPC_URL || "https://api.mainnet-beta.solana.com", { perMinute: 120, maxRetries: 2 });

  let holdings;
  try {
    holdings = await rpc.getHoldings(owner);
  } catch {
    return fail(502, "Couldn't read the wallet from Solana right now. Try again in a minute.");
  }

  const { cohorts } = await loadSiteData();
  const rows = buildBoard(cohorts).rows;

  try {
    const wallet = await assessWallet({
      client: createClient({ apiKey, maxRetries: 1 }),
      owner,
      holdings,
      rows,
      transitions: await loadTransitions(),
    });
    return Response.json({ ...wallet, rule: DEFAULT_RULE }, { headers: CACHE });
  } catch {
    return fail(502, "CoinGecko didn't answer. Try again in a minute.");
  }
}
