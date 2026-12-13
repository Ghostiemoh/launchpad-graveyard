import { describe, expect, it } from "vitest";
import { buildCertificate, lifespanText, outlivedText, pickPools } from "./certificate";

const H = 3_600;
const T0 = Date.parse("2026-12-03T02:00:00Z") / 1000;

const pool = (address: string, dex: string, created: string, reserve = "0") => ({
  attributes: { address, pool_created_at: created, reserve_in_usd: reserve },
  relationships: { dex: { data: { id: dex } } },
});

describe("pickPools", () => {
  it("takes the launch pool first, then the deepest others", () => {
    const pools = [
      pool("swap-small", "pumpswap", "2026-12-04T00:00:00Z", "10"),
      pool("curve", "pump-fun", "2026-12-03T02:10:00Z"),
      pool("swap-big", "pumpswap", "2026-12-03T21:00:00Z", "9000"),
      pool("swap-mid", "pumpswap", "2026-12-05T00:00:00Z", "500"),
    ];
    expect(pickPools(pools)).toEqual(["curve", "swap-big", "swap-mid"]);
  });
});

describe("buildCertificate", () => {
  it("measures the life and ranks it against the launchpad's curve", async () => {
    const client = {
      async get(path: string) {
        if (path.endsWith("/pools")) {
          return {
            data: [pool("curve", "pump-fun", "2026-12-03T02:10:00Z")],
            included: [{ id: "solana_M", attributes: { name: "Moon", symbol: "MOON" } }],
          };
        }
        return { data: { attributes: { ohlcv_list: [[T0, 0, 0, 0, 0, 4_000], [T0 + 2 * H, 0, 0, 0, 0, 300]] } } };
      },
    };
    const curve = [
      { hours: 0, survival: 1 },
      { hours: 1, survival: 0.2 },
      { hours: 10, survival: 0.05 },
    ];
    const c = await buildCertificate(client, "M", T0 + 10 * 24 * H, { "pump-fun": curve });
    expect(c).toMatchObject({ name: "Moon", launchpad: "pump-fun", launchpadName: "Pump.fun" });
    expect(c.life).toMatchObject({ dead: true, peakHourUsd: 4_000 });
    expect(c.life!.lifespanHours).toBeCloseTo((3 * H - 600) / H, 2);
    expect(c.lastActiveAt).toBe(T0 + 3 * H);
    expect(c.outlived).toBeCloseTo(0.8);
  });

  it("gives hold odds for a token still trading", async () => {
    const client = {
      async get(path: string) {
        if (path.endsWith("/pools")) return { data: [pool("curve", "pump-fun", "2026-12-03T02:10:00Z")] };
        // Active from launch through the hour starting at T0 + 5h.
        return { data: { attributes: { ohlcv_list: [[T0 + 2 * H, 0, 0, 0, 0, 900], [T0 + 5 * H, 0, 0, 0, 0, 200]] } } };
      },
    };
    const launch = Date.parse("2026-12-03T02:10:00Z") / 1000;
    const hold = {
      launchpad: "pump-fun",
      curve: [
        { hours: 0, survival: 1 },
        { hours: 2, survival: 0.5 },
        { hours: 20, survival: 0.1 },
      ],
      atRisk: [
        { hours: 0, tokens: 100 },
        { hours: 2, tokens: 50 },
        { hours: 20, tokens: 10 },
      ],
      followedHours: 200,
      sampled: 100,
    };
    const c = await buildCertificate(client, "M", T0 + 7 * H, {}, { "pump-fun": hold });
    expect(c.life!.dead).toBe(false);
    expect(c.hold).toMatchObject({ status: "thin", basedOn: 10 });
    expect(c.hold!.livedHours).toBeCloseTo((T0 + 6 * H - launch) / H, 5);
    expect(c.hold!.quietHours).toBeCloseTo(1, 5);
    expect(c.hold!.probability).toBeCloseTo(0.2, 5);
  });

  it("returns no life when the token has no pools", async () => {
    const c = await buildCertificate({ get: async () => ({ data: [] }) }, "M", T0);
    expect(c.life).toBeNull();
  });
});

describe("lifespanText", () => {
  it("reads naturally", () => {
    expect(lifespanText(0.3)).toBe("under an hour");
    expect(lifespanText(1)).toBe("1 hour");
    expect(lifespanText(30)).toBe("30 hours");
    expect(lifespanText(100)).toBe("4 days");
  });
});

describe("outlivedText", () => {
  it("never claims 100%", () => {
    expect(outlivedText(0.9995)).toBe("more than 99%");
    expect(outlivedText(0.79)).toBe("79%");
  });
});
