import { describe, expect, it } from "vitest";
import { allSupported, checkFeatures } from "../src/core/requirements";

const upTo = (max: number) => (v: string) => Number(v) <= max;

describe("checkFeatures", () => {
  it("PowerPointApi 1.8 지원 시 모든 기능 사용 가능", () => {
    expect(allSupported(checkFeatures(upTo(1.8)))).toBe(true);
  });
  it("1.5까지만 지원하면 그룹·표가 빠진다", () => {
    const s = checkFeatures(upTo(1.5));
    expect(allSupported(s)).toBe(false);
    expect(s.filter((x) => !x.supported).map((x) => x.feature)).toEqual(["groupAndTable"]);
  });
});
