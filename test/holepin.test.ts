import { describe, expect, it } from "vitest";
import { baseFree, baseWall, chainFree, chainWall, gdtAssembly } from "../src/core/holepin";
import { sym } from "../src/core/material";

const H = sym(10, 0.2), P = sym(9, 0.2), d = (n: number) => sym(n, 0.2);

describe("홀/핀 간섭(DCS 화면 값과 비교)", () => {
  it("Chain 자유 이동: 편측 +0.2, 양측 +0.1", () => {
    const r = chainFree(H, P, d(50), d(50));
    expect(r.c).toBeCloseTo(0.6);
    expect(r.mismatch).toBeCloseTo(0.4);
    expect(r.oneSide).toBeCloseTo(0.2);
    expect(r.bothSides).toBeCloseTo(0.1);
  });
  it("Base Line 자유 이동: 편측 −0.2, 양측 −0.1", () => {
    const r = baseFree(H, P, d(25), d(75), d(25), d(75));
    expect(r.holeSpacing).toEqual({ min: 49.6, max: 50.4 });
    expect(r.oneSide).toBeCloseTo(-0.2);
    expect(r.bothSides).toBeCloseTo(-0.1);
  });
  it("Chain 한쪽 벽: 첫째 −0.1, 둘째 −0.5", () => {
    const r = chainWall(H, P, d(25), d(50), d(25), d(50));
    expect(r.pairs.map((p) => p.margin)).toEqual([-0.1, -0.5]);
    expect(r.worst).toBe(-0.5);
  });
  it("Base Line 한쪽 벽: 첫째·둘째 −0.1", () => {
    const r = baseWall(H, P, d(25), d(75), d(25), d(75));
    expect(r.pairs.map((p) => p.margin)).toEqual([-0.1, -0.1]);
  });
  it("GD&T 2 FOS RFS: 9±0.2/9±0.2, Ø0.3 → 편측 −1, 양측 −0.5", () => {
    const r = gdtAssembly({ size: sym(9, 0.2), pos: 0.3, mod: "RFS" }, { size: sym(9, 0.2), pos: 0.3, mod: "RFS" });
    expect(r.oneSide).toBeCloseTo(-1);
    expect(r.bothSides).toBeCloseTo(-0.5);
  });
  it("GD&T Pattern RFS: 10±0.2/9±0.2, Ø0.3 → 경계 접촉 0", () => {
    const r = gdtAssembly({ size: H, pos: 0.3, mod: "RFS" }, { size: P, pos: 0.3, mod: "RFS" });
    expect(r.holeBoundary).toBeCloseTo(9.5);
    expect(r.pinBoundary).toBeCloseTo(9.5);
    expect(r.oneSide).toBe(0);
  });
  it("MMC 최악 경계는 RFS와 같고(VC), LMC는 크기 공차 폭만큼 나빠진다", () => {
    const mmc = gdtAssembly({ size: H, pos: 0.3, mod: "MMC" }, { size: P, pos: 0.3, mod: "MMC" });
    expect(mmc.oneSide).toBe(0);
    const lmc = gdtAssembly({ size: H, pos: 0.3, mod: "LMC" }, { size: P, pos: 0.3, mod: "LMC" });
    expect(lmc.holeBoundary).toBeCloseTo(9.1);
    expect(lmc.pinBoundary).toBeCloseTo(9.9);
    expect(lmc.oneSide).toBeCloseTo(-0.8);
  });
  it("공차 입력 오류", () => {
    expect(() => chainFree(H, P, { nominal: 50, upper: -0.1, lower: 0.1 }, d(50))).toThrow();
  });
});
