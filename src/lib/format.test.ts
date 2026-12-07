import { describe, expect, it } from "vitest";
import { int, pct, shortDate } from "./format";

describe("pct", () => {
  it.each([
    [0.375, "38%"],
    [0.044, "4.4%"],
    [0.0027, "0.27%"],
    [0, "0%"],
    [null, "n/a"],
  ] as const)("formats %s as %s", (v, out) => {
    expect(pct(v)).toBe(out);
  });
});

describe("int and shortDate", () => {
  it("formats counts and dates", () => {
    expect(int(34120)).toBe("34,120");
    expect(shortDate("2026-12-06")).toBe("6 Dec");
  });
});
