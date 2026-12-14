import { describe, expect, it } from "vitest";
import { allSupported, checkFeatures } from "../src/core/requirements";


const upTo = (maxMinor: number) => (v: string) => Number(v.split(".")[1]) <= maxMinor;

describe("checkFeatures", () => {
  it("PowerPointApi 1.8 지원 시 기본 기능 모두 사용 가능(회전만 미지원)", () => {
    const s = checkFeatures(upTo(8));
    expect(allSupported(s)).toBe(true);
    expect(s.filter((x) => !x.supported).map((x) => x.feature)).toEqual(["rotation"]);
  });
  it("1.5까지만 지원하면 그룹·표가 빠진다", () => {
    const s = checkFeatures(upTo(5));
    expect(allSupported(s)).toBe(false);
    expect(s.filter((x) => !x.supported).map((x) => x.feature)).toEqual(["groupAndTable", "rotation"]);
  });
});
