import { describe, expect, it } from "vitest";
import { buildResult, chunk, gatherMints, scoreTokens, summarize, type ApiClient } from "./collect";
import { cohortWindows } from "./cohort";
import { DEFAULT_RULE, type TokenSnapshot } from "./survival";

const pool = (token: string) => ({
  id: `solana_pool_${token}`,
  type: "pool",
  attributes: {},
  relationships: { base_token: { data: { id: `solana_${token}`, type: "token" } } },
});

const tokenRes = (addr: string, graduated = false) => ({
  id: `solana_${addr}`,
  type: "token",
  attributes: {
    address: addr,
    total_reserve_in_usd: "5000",
    volume_usd: { h24: "2000" },
    launchpad_details: { completed: graduated },
  },
  relationships: { top_pools: { data: [{ id: `solana_tp_${addr}`, type: "pool" }] } },
});

const topPool = (addr: string, trades: number) => ({
  id: `solana_tp_${addr}`,
  type: "pool",
  attributes: { transactions: { h24: { buys: trades, sells: 0 } } },
});

/** Fake API: window hourMin decides which tokens come back; full pages are 20 long. */
function fakeClient(
  pagesByWindow: Record<number, string[][]>,
  liveTokens = new Set<string>(),
  unknownTokens = new Set<string>(),
) {
  const calls: Array<{ path: string; params?: Record<string, string | number> }> = [];
  const client: ApiClient = {
    get: async (path, params) => {
      calls.push({ path, params });
      if (path === "/onchain/pools/megafilter") {
        const pages = pagesByWindow[Number(params!.pool_created_hour_min)] ?? [];
        const page = pages[Number(params!.page) - 1] ?? [];
        return { data: page.map(pool) };
      }
      const addrs = path.split("/").pop()!.split(",").filter((a) => !unknownTokens.has(a));
      return {
        data: addrs.map((a) => tokenRes(a)),
        included: addrs.map((a) => topPool(a, liveTokens.has(a) ? 50 : 0)),
      };
    },
  };
  return { client, calls };
}

const full = (prefix: string) => Array.from({ length: 20 }, (_, i) => `${prefix}${i}`);
const mf = (calls: ReturnType<typeof fakeClient>["calls"]) => calls.filter((c) => c.path === "/onchain/pools/megafilter");

describe("chunk", () => {
  it("splits into groups of at most n", () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(chunk([], 30)).toEqual([]);
  });
});

describe("gatherMints", () => {
  it("queries every window and pages until a short page", async () => {
    const { client, calls } = fakeClient({ 24: [full("a"), ["b0", "b1"]] });
    const mints = await gatherMints({ client, launchpad: "pump-fun", windows: cohortWindows(1), pagesPerWindow: 3 });
    // window 24 takes 2 pages (the second is short); the other 23 return empty on page 1
    expect(mf(calls)).toHaveLength(2 + 23);
    expect(mf(calls).every((c) => c.params!.dexes === "pump-fun")).toBe(true);
    expect(mints).toHaveLength(22);
  });

  it("stops at pagesPerWindow even when pages stay full", async () => {
    const { client, calls } = fakeClient({ 24: [full("a"), full("b"), full("c")] });
    await gatherMints({ client, launchpad: "pump-fun", windows: [{ hourMin: 24, hourMax: 25 }], pagesPerWindow: 2 });
    expect(mf(calls)).toHaveLength(2);
  });

  it("dedupes tokens seen in several windows", async () => {
    const { client } = fakeClient({ 24: [full("a")], 25: [full("a").slice(0, 5)] });
    const mints = await gatherMints({ client, launchpad: "pump-fun", windows: cohortWindows(1), pagesPerWindow: 1 });
    expect(mints).toHaveLength(20);
  });
});

describe("scoreTokens", () => {
  it("looks tokens up 30 at a time with top pools included", async () => {
    const { client, calls } = fakeClient({});
    const mints = [...full("a"), ...full("b"), ...full("c")];
    const tokens = await scoreTokens(client, mints);
    expect(tokens).toHaveLength(60);
    const batches = calls.filter((c) => c.path.startsWith("/onchain/networks/solana/tokens/multi/"));
    expect(batches).toHaveLength(2);
    expect(batches.every((c) => c.params!.include === "top_pools")).toBe(true);
  });

  it("counts tokens CoinGecko does not return as dead, never drops them", async () => {
    const { client } = fakeClient({}, new Set(["x0"]), new Set(["x2"]));
    const tokens = await scoreTokens(client, ["x0", "x1", "x2"]);
    expect(tokens.map((t) => t.address).sort()).toEqual(["x0", "x1", "x2"]);
    expect(tokens.find((t) => t.address === "x2")).toMatchObject({ trades24h: 0, totalReserveUsd: 0, volume24hUsd: 0 });
  });
});

describe("buildResult", () => {
  const t = (over: Partial<TokenSnapshot>): TokenSnapshot => ({
    address: "a",
    totalReserveUsd: 5000,
    volume24hUsd: 2000,
    trades24h: 50,
    graduated: false,
    ...over,
  });

  it("scores survival and graduation for a cohort", () => {
    const r = buildResult({
      launchpad: "meteora-dbc",
      launchDate: "2026-12-01",
      ageDays: 7,
      source: "registry",
      rule: DEFAULT_RULE,
      tokens: [t({ graduated: true }), t({ trades24h: 0, graduated: true }), t({ trades24h: 0 }), t({ trades24h: 0 })],
      now: Date.UTC(2026, 11, 8, 6),
    });
    expect(r).toMatchObject({ launchpad: "meteora-dbc", launchDate: "2026-12-01", ageDays: 7, source: "registry" });
    expect(r.collectedAt).toBe("2026-12-08T06:00:00.000Z");
    expect(r.survival.alive).toBe(1);
    expect(r.survival.total).toBe(4);
    expect(r.graduation).toEqual({ count: 2, rate: 0.5 });
  });

  it("handles an empty cohort", () => {
    const r = buildResult({ launchpad: "heaven", launchDate: "2026-12-01", ageDays: 6, source: "registry", rule: DEFAULT_RULE, tokens: [], now: 0 });
    expect(r.survival.rate).toBeNull();
    expect(r.graduation).toEqual({ count: 0, rate: null });
  });
});

describe("summarize", () => {
  it("drops the token list but keeps the scores", () => {
    const r = buildResult({
      launchpad: "pump-fun",
      launchDate: "2026-12-06",
      ageDays: 1,
      source: "registry",
      rule: DEFAULT_RULE,
      tokens: [
        { address: "t0", totalReserveUsd: 5000, volume24hUsd: 2000, trades24h: 50, graduated: false },
        { address: "t1", totalReserveUsd: 0, volume24hUsd: 0, trades24h: 0, graduated: false },
      ],
      now: 0,
    });
    const s = summarize(r);
    expect(s).not.toHaveProperty("tokens");
    expect(s.sampled).toBe(2);
    expect(s.survival.alive).toBe(1);
  });
});
