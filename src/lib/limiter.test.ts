import { describe, expect, it } from "vitest";
import { createLimiter } from "./limiter";

function fakeClock() {
  let t = 0;
  const sleeps: number[] = [];
  return {
    now: () => t,
    sleep: async (ms: number) => {
      sleeps.push(ms);
      t += ms;
    },
    advance: (ms: number) => {
      t += ms;
    },
    sleeps,
  };
}

describe("createLimiter", () => {
  it("lets calls through without waiting while under the limit", async () => {
    const c = fakeClock();
    const acquire = createLimiter({ perMinute: 3, now: c.now, sleep: c.sleep });
    await acquire();
    await acquire();
    await acquire();
    expect(c.sleeps).toEqual([]);
  });

  it("waits until the oldest call leaves the 60s window", async () => {
    const c = fakeClock();
    const acquire = createLimiter({ perMinute: 2, now: c.now, sleep: c.sleep });
    await acquire(); // t=0
    c.advance(10_000);
    await acquire(); // t=10s
    await acquire(); // must wait until t=60s
    expect(c.sleeps).toEqual([50_000]);
    expect(c.now()).toBe(60_000);
  });

  it("frees capacity once a minute has passed", async () => {
    const c = fakeClock();
    const acquire = createLimiter({ perMinute: 1, now: c.now, sleep: c.sleep });
    await acquire();
    c.advance(60_000);
    await acquire();
    expect(c.sleeps).toEqual([]);
  });

  it("rejects a non-positive limit", () => {
    expect(() => createLimiter({ perMinute: 0 })).toThrow();
  });
});
