import type { AgeWindow } from "./cohort";
import { createLimiter } from "./limiter";

export type Params = Record<string, string | number>;

interface FetchResponse {
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
  text(): Promise<string>;
}

type FetchFn = (url: string, init?: { headers?: Record<string, string> }) => Promise<FetchResponse>;

export interface ClientOptions {
  apiKey: string;
  baseUrl?: string;
  fetch?: FetchFn;
  acquire?: () => Promise<void>;
  sleep?: (ms: number) => Promise<void>;
  maxRetries?: number;
}

const realSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * CoinGecko Pro API client. The key goes in a header, never the URL, so it
 * can't leak into logs. Retries 429 and 5xx with exponential backoff.
 */
export function createClient({
  apiKey,
  baseUrl = "https://pro-api.coingecko.com/api/v3",
  fetch: fetchFn = fetch as unknown as FetchFn,
  // Analyst allows 500/min; stay under it.
  acquire = createLimiter({ perMinute: 450 }),
  sleep = realSleep,
  maxRetries = 4,
}: ClientOptions) {
  if (!apiKey) throw new Error("COINGECKO_API_KEY is not set");

  async function get<T = unknown>(path: string, params: Params = {}): Promise<T> {
    const qs = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)])).toString();
    const url = `${baseUrl}${path}${qs ? `?${qs}` : ""}`;

    for (let attempt = 0; ; attempt++) {
      await acquire();
      let res: FetchResponse;
      try {
        res = await fetchFn(url, {
          headers: { accept: "application/json", "x-cg-pro-api-key": apiKey },
        });
        // Read the body inside the try: a connection can also drop mid-body ("terminated").
        if (res.ok) return (await res.json()) as T;
      } catch (err) {
        // Dropped connection or DNS hiccup: retry like a 5xx.
        if (attempt >= maxRetries) throw err;
        await sleep(1_000 * 2 ** attempt);
        continue;
      }

      const retryable = res.status === 429 || res.status >= 500;
      if (!retryable || attempt >= maxRetries) {
        throw new Error(`CoinGecko ${res.status} on ${path}`);
      }
      await sleep(1_000 * 2 ** attempt);
    }
  }

  return { get };
}

export function megafilterParams(launchpad: string, w: AgeWindow, page: number): Params {
  return {
    networks: "solana",
    dexes: launchpad,
    pool_created_hour_min: w.hourMin,
    pool_created_hour_max: w.hourMax,
    sort: "pool_created_at_desc",
    include: "base_token",
    page,
  };
}
