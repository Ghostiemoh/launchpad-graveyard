import { describe, expect, it } from "vitest";
import { chunk, collectCohort, summarize, type ApiClient } from "./collect";
import { DEFAULT_RULE } from "./survival";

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
function fakeClient(pagesByWindow: Record<number, string[][]>, liveTokens: Set<string>, grads = new Set<string>()) {
  const calls: Array<{ path: string; params?: Record<string, string | number> }> = [];
  const client: ApiClient = {
    get: async (path, params) => {
      calls.push({ path, params });
      if (path === "/onchain/pools/megafilter") {
        const pages = pagesByWindow[Number(params!.pool_created_hour_min)] ?? [];
        const page = pages[Number(params!.page) - 1] ?? [];
        return { data: page.map(pool) };
      }
      const addrs = path.split("/").pop()!.split(",");
      return {
        data: addrs.map((a) => tokenRes(a, grads.has(a))),
        included: addrs.map((a) => topPool(a, liveTokens.has(a) ? 50 : 0)),
      };
    },
  };
  return { client, calls };
}

const full = (prefix: string) => Array.from({ length: 20 }, (_, i) => `${prefix}${i}`);

describe("chunk", () => {
  it("splits into groups of at most n", () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(chunk([], 30)).toEqual([]);
  });
});

describe("collectCohort", () => {
  it("queries all 24 windows and pages until a short page", async () => {
    const { client, calls } = fakeClient({ 24: [full("a"), ["b0", "b1"]] }, new Set());
    await collectCohort({ client, launchpad: "pump-fun", ageDays: 1, pagesPerWindow: 3, rule: DEFAULT_RULE, now: () => 0 });
    const mf = calls.filter((c) => c.path === "/onchain/pools/megafilter");
    // window at hour 24 takes 2 pages (second is short); the other 23 windows return empty on page 1
    expect(mf).toHaveLength(2 + 23);
    expect(mf.every((c) => c.params!.dexes === "pump-fun")).toBe(true);
  });

  it("stops at pagesPerWindow even when pages stay full", async () => {
    const { client, calls } = fakeClient({ 24: [full("a"), full("b"), full("c")] }, new Set());
    await collectCohort({ client, launchpad: "pump-fun", ageDays: 1, pagesPerWindow: 2, rule: DEFAULT_RULE, now: () => 0 });
    const win = calls.filter((c) => c.path === "/onchain/pools/megafilter" && c.params!.pool_created_hour_min === 24);
    expect(win).toHaveLength(2);
  });

  it("dedupes tokens and batches lookups 30 at a time", async () => {
    const tokens = [...full("a"), ...full("b"), ...full("c")]; // 60 unique
    const { client, calls } = fakeClient(
      { 24: [full("a")], 25: [full("b")], 26: [full("c")], 27: [full("a").slice(0, 5)] },
      new Set(),
    );
    const r = await collectCohort({ client, launchpad: "pump-fun", ageDays: 1, pagesPerWindow: 1, rule: DEFAULT_RULE, now: () => 0 });
    expect(r.tokens).toHaveLength(tokens.length);
    const batches = calls.filter((c) => c.path.startsWith("/onchain/networks/solana/tokens/multi/"));
    expect(batches).toHaveLength(2);
    expect(batches.every((c) => c.params!.include === "top_pools")).toBe(true);
  });

  it("scores survival and graduation for the cohort", async () => {
    const { client } = fakeClient(
      { 168: [["x0", "x1", "x2", "x3"]] },
      new Set(["x0"]),
      new Set(["x0", "x1"]),
    );
    const r = await collectCohort({
      client,
      launchpad: "meteora-dbc",
      ageDays: 7,
      pagesPerWindow: 1,
      rule: DEFAULT_RULE,
      now: () => Date.UTC(2026, 11, 8, 6),
    });
    expect(r.launchpad).toBe("meteora-dbc");
    expect(r.ageDays).toBe(7);
    expect(r.collectedAt).toBe("2026-12-08T06:00:00.000Z");
    expect(r.survival.alive).toBe(1);
    expect(r.survival.total).toBe(4);
    expect(r.graduation).toEqual({ count: 2, rate: 0.5 });
  });

  it("returns an empty cohort cleanly", async () => {
    const { client } = fakeClient({}, new Set());
    const r = await collectCohort({ client, launchpad: "heaven", ageDays: 30, pagesPerWindow: 1, rule: DEFAULT_RULE, now: () => 0 });
    expect(r.tokens).toEqual([]);
    expect(r.survival.rate).toBeNull();
    expect(r.graduation).toEqual({ count: 0, rate: null });
  });
});

describe("summarize", () => {
  it("drops the token list but keeps the scores", async () => {
    const { client } = fakeClient({ 24: [["t0", "t1"]] }, new Set(["t0"]));
    const r = await collectCohort({ client, launchpad: "pump-fun", ageDays: 1, pagesPerWindow: 1, rule: DEFAULT_RULE, now: () => 0 });
    const s = summarize(r);
    expect(s).not.toHaveProperty("tokens");
    expect(s.sampled).toBe(2);
    expect(s.survival.alive).toBe(1);
    expect(s.launchpad).toBe("pump-fun");
  });
});
