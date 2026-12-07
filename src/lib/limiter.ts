export interface LimiterOptions {
  perMinute: number;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

const WINDOW_MS = 60_000;

const realSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * Sliding-window limiter: at most `perMinute` calls in any 60s span.
 * Returns an `acquire` function to await before each request.
 */
export function createLimiter({ perMinute, now = Date.now, sleep = realSleep }: LimiterOptions) {
  if (!(perMinute > 0)) throw new Error(`perMinute must be positive, got ${perMinute}`);
  const stamps: number[] = [];

  return async function acquire(): Promise<void> {
    for (;;) {
      const t = now();
      while (stamps.length && t - stamps[0] >= WINDOW_MS) stamps.shift();
      if (stamps.length < perMinute) {
        stamps.push(t);
        return;
      }
      await sleep(stamps[0] + WINDOW_MS - t);
    }
  };
}
