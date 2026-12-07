import { describe, expect, it } from "vitest";
import { createClient, megafilterParams } from "./client";

type Call = { url: string; headers: Record<string, string> };

function fakeFetch(responses: Array<{ status: number; body?: unknown }>) {
  const calls: Call[] = [];
  const fetchFn = async (url: string, init?: { headers?: Record<string, string> }) => {
    calls.push({ url, headers: init?.headers ?? {} });
    const r = responses.shift() ?? { status: 200, body: {} };
    return {
      ok: r.status >= 200 && r.status < 300,
      status: r.status,
      json: async () => r.body,
      text: async () => JSON.stringify(r.body ?? ""),
    };
  };
  return { fetchFn, calls };
}

const noWait = async () => {};

describe("createClient", () => {
  it("sends the pro API key header and query params", async () => {
    const { fetchFn, calls } = fakeFetch([{ status: 200, body: { data: [] } }]);
    const client = createClient({ apiKey: "k", fetch: fetchFn, acquire: noWait, sleep: noWait });
    await client.get("/onchain/pools/megafilter", { networks: "solana", page: 2 });
    expect(calls[0].url).toBe(
      "https://pro-api.coingecko.com/api/v3/onchain/pools/megafilter?networks=solana&page=2",
    );
    expect(calls[0].headers["x-cg-pro-api-key"]).toBe("k");
  });

  it("retries on 429 and 5xx, then returns the body", async () => {
    const { fetchFn, calls } = fakeFetch([
      { status: 429 },
      { status: 503 },
      { status: 200, body: { data: [1] } },
    ]);
    const client = createClient({ apiKey: "k", fetch: fetchFn, acquire: noWait, sleep: noWait });
    await expect(client.get("/x")).resolves.toEqual({ data: [1] });
    expect(calls).toHaveLength(3);
  });

  it("gives up after maxRetries", async () => {
    const { fetchFn } = fakeFetch([{ status: 429 }, { status: 429 }, { status: 429 }]);
    const client = createClient({
      apiKey: "k",
      fetch: fetchFn,
      acquire: noWait,
      sleep: noWait,
      maxRetries: 2,
    });
    await expect(client.get("/x")).rejects.toThrow(/429/);
  });

  it("does not retry other 4xx errors", async () => {
    const { fetchFn, calls } = fakeFetch([{ status: 401 }]);
    const client = createClient({ apiKey: "k", fetch: fetchFn, acquire: noWait, sleep: noWait });
    await expect(client.get("/x")).rejects.toThrow(/401/);
    expect(calls).toHaveLength(1);
  });

  it("retries when the connection drops (fetch throws)", async () => {
    let n = 0;
    const flaky = async () => {
      n++;
      if (n < 3) throw new TypeError("fetch failed");
      return { ok: true, status: 200, json: async () => ({ data: [7] }), text: async () => "" };
    };
    const client = createClient({ apiKey: "k", fetch: flaky, acquire: noWait, sleep: noWait });
    await expect(client.get("/x")).resolves.toEqual({ data: [7] });
    expect(n).toBe(3);
  });

  it("retries when the body read is cut off (terminated)", async () => {
    let n = 0;
    const cut = async () => {
      n++;
      return {
        ok: true,
        status: 200,
        json: async () => {
          if (n < 2) throw new TypeError("terminated");
          return { data: [9] };
        },
        text: async () => "",
      };
    };
    const client = createClient({ apiKey: "k", fetch: cut, acquire: noWait, sleep: noWait });
    await expect(client.get("/x")).resolves.toEqual({ data: [9] });
    expect(n).toBe(2);
  });

  it("gives up on dropped connections after maxRetries", async () => {
    const dead = async (): Promise<never> => {
      throw new TypeError("fetch failed");
    };
    const client = createClient({ apiKey: "k", fetch: dead, acquire: noWait, sleep: noWait, maxRetries: 2 });
    await expect(client.get("/x")).rejects.toThrow(/fetch failed/);
  });

  it("never puts the key in the URL", async () => {
    const { fetchFn, calls } = fakeFetch([{ status: 200, body: {} }]);
    const client = createClient({ apiKey: "secret", fetch: fetchFn, acquire: noWait, sleep: noWait });
    await client.get("/x", { a: 1 });
    expect(calls[0].url).not.toContain("secret");
  });

  it("requires an API key", () => {
    expect(() => createClient({ apiKey: "" })).toThrow(/COINGECKO_API_KEY/);
  });
});

describe("megafilterParams", () => {
  it("builds a Solana launchpad query for one age window and page", () => {
    expect(megafilterParams("pump-fun", { hourMin: 168, hourMax: 169 }, 3)).toEqual({
      networks: "solana",
      dexes: "pump-fun",
      pool_created_hour_min: 168,
      pool_created_hour_max: 169,
      sort: "pool_created_at_desc",
      include: "base_token",
      page: 3,
    });
  });
});
