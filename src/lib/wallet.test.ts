import { describe, expect, it } from "vitest";
import { assessToken, assessWallet, parseHoldings, WALLET_TOKEN_CAP } from "./wallet";
import type { ApiClient } from "./collect";
import type { BoardRow } from "./board";

const OWNER = "NMgfqcn6BoS1k6yZoYfureFGPChTdUAgJAQpuhzdLBZ";

const acct = (mint: string, amount: string, uiAmount: number) => ({
  account: { data: { parsed: { info: { mint, tokenAmount: { amount, uiAmount } } } } },
});

describe("parseHoldings", () => {
  it("keeps non-zero balances and merges accounts of the same mint", () => {
    const h = parseHoldings([
      { value: [acct("A", "0", 0), acct("B", "500", 0.5), acct("B", "1500", 1.5)] },
      { value: [acct("C", "7", 7)] },
    ]);
    expect(h).toEqual([
      { mint: "B", uiAmount: 2 },
      { mint: "C", uiAmount: 7 },
    ]);
  });

  it("handles an empty wallet", () => {
    expect(parseHoldings([{ value: [] }, { value: [] }])).toEqual([]);
  });
});

const row: BoardRow = {
  launchpad: "pump-fun",
  name: "Pump.fun",
  points: [1, 3, 5].map((ageDays, i) => ({
    ageDays,
    launchDate: "2026-12-01",
    source: "registry" as const,
    rate: [0.17, 0.004, 0.002][i],
    low: 0,
    high: 1,
    sampled: 1000,
    population: 30000,
    weighted: true,
  })),
};

/** Fake CoinGecko: tokens/multi for prices + launchpad flags, tokens/{mint}/pools for launch and activity. */
function fakeClient(opts: { launchpadMints: string[]; aliveMints: string[]; price?: number }) {
  const calls: string[] = [];
  const now = Date.parse("2026-12-07T12:00:00Z");
  const client: ApiClient = {
    get: async (path) => {
      calls.push(path);
      if (path.includes("/tokens/multi/")) {
        const addrs = path.split("/").pop()!.split(",");
        return {
          data: addrs.map((a) => ({
            id: `solana_${a}`,
            type: "token",
            attributes: {
              address: a,
              symbol: a.toUpperCase(),
              name: a,
              price_usd: String(opts.price ?? 0.001),
              launchpad_details: opts.launchpadMints.includes(a) ? { completed: false } : null,
            },
          })),
        };
      }
      const mint = path.split("/")[5];
      const alive = opts.aliveMints.includes(mint);
      return {
        data: [
          {
            attributes: {
              pool_created_at: new Date(now - 2 * 86_400_000).toISOString(),
              reserve_in_usd: alive ? "5000" : "10",
              volume_usd: { h24: alive ? "2000" : "0" },
              transactions: { h24: { buys: alive ? 40 : 0, sells: 0 } },
            },
            relationships: { dex: { data: { id: "pump-fun" } } },
          },
        ],
        included: [{ id: `solana_${mint}`, attributes: { name: mint, symbol: mint.toUpperCase() } }],
      };
    },
  };
  return { client, calls, now };
}

describe("assessToken", () => {
  it("returns launchpad, age, status and odds for one mint", async () => {
    const { client, now } = fakeClient({ launchpadMints: ["live1"], aliveMints: ["live1"] });
    const a = await assessToken(client, "live1", [row], now);
    expect(a).toMatchObject({ launchpad: "pump-fun", launchpadName: "Pump.fun", alive: true, status: "alive", tracked: true });
    expect(a.ageDays).toBeCloseTo(2, 5);
    expect(a.odds?.basis).toBe("given-alive-now");
  });
});

describe("assessToken status", () => {
  it("calls a quiet token under a day old 'too new', not dead, and still gives from-launch odds", async () => {
    const { client, now } = fakeClient({ launchpadMints: ["fresh"], aliveMints: [] });
    // fakeClient pools are 2 days old; re-time this one to 2 hours
    const young = await assessToken(client, "fresh", [row], now - 2 * 86_400_000 + 2 * 3_600_000);
    expect(young.status).toBe("too-new");
    expect(young.odds?.basis).toBe("from-launch");
  });

  it("calls a quiet token over a day old dead", async () => {
    const { client, now } = fakeClient({ launchpadMints: ["old"], aliveMints: [] });
    const a = await assessToken(client, "old", [row], now);
    expect(a.status).toBe("dead");
    expect(a.odds?.basis).toBe("already-dead");
  });
});

describe("assessWallet", () => {
  it("skips non-launchpad tokens, scores the rest and sums value by status", async () => {
    const { client, calls, now } = fakeClient({ launchpadMints: ["live1", "dead1", "dead2"], aliveMints: ["live1"], price: 0.5 });
    const holdings = [
      { mint: "usdc", uiAmount: 100 },
      { mint: "live1", uiAmount: 10 },
      { mint: "dead1", uiAmount: 4 },
      { mint: "dead2", uiAmount: 2 },
    ];
    const w = await assessWallet({ client, owner: OWNER, holdings, rows: [row], now });

    expect(w.tokensHeld).toBe(4);
    expect(w.launchpadTokens).toBe(3);
    expect(w.tokens.map((t) => t.mint).sort()).toEqual(["dead1", "dead2", "live1"]);
    expect(w.summary).toEqual({ alive: 1, dead: 2, tooNew: 0, valueAliveUsd: 5, valueDeadUsd: 3 });
    // No pools lookup for the non-launchpad token
    expect(calls.some((c) => c.includes("/tokens/usdc/pools"))).toBe(false);
  });

  it(`looks at no more than ${WALLET_TOKEN_CAP} launchpad tokens, largest holding value first`, async () => {
    const mints = Array.from({ length: WALLET_TOKEN_CAP + 5 }, (_, i) => `m${i}`);
    const { client, now } = fakeClient({ launchpadMints: mints, aliveMints: [] });
    const holdings = mints.map((mint, i) => ({ mint, uiAmount: i + 1 }));
    const w = await assessWallet({ client, owner: OWNER, holdings, rows: [row], now });
    expect(w.launchpadTokens).toBe(WALLET_TOKEN_CAP + 5);
    expect(w.tokens).toHaveLength(WALLET_TOKEN_CAP);
    expect(w.tokens[0].mint).toBe(`m${WALLET_TOKEN_CAP + 4}`);
  });

  it("handles a wallet with no launchpad tokens", async () => {
    const { client, now } = fakeClient({ launchpadMints: [], aliveMints: [] });
    const w = await assessWallet({ client, owner: OWNER, holdings: [{ mint: "usdc", uiAmount: 1 }], rows: [row], now });
    expect(w).toMatchObject({ tokensHeld: 1, launchpadTokens: 0, tokens: [], summary: { alive: 0, dead: 0, tooNew: 0 } });
  });
});
