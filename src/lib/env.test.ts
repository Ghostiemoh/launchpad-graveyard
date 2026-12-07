import { describe, expect, it } from "vitest";
import { parseList } from "./env";

describe("parseList", () => {
  it("splits and trims a comma list", () => {
    expect(parseList(" pump-fun, bags-fm ,")).toEqual(["pump-fun", "bags-fm"]);
  });

  it("treats unset, empty or blank values as not set", () => {
    expect(parseList(undefined)).toBeUndefined();
    expect(parseList("")).toBeUndefined();
    expect(parseList(" , ")).toBeUndefined();
  });
});
