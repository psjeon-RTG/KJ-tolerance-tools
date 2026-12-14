import { describe, expect, it } from "vitest";
import { evaluatePosition, manualFit, material, measuredPosition, sym } from "../src/core/material";

describe("재료조건", () => {
  it("구멍 Ø10±0.2, ⌖Ø0.1Ⓜ, 실제 10.1 → 보너스 0.3, 허용 0.4, VC 9.7, RC 10.7 (DCS 화면과 일치)", () => {
    const r = material("hole", sym(10, 0.2), 0.1, "MMC", 10.1);
    expect(r).toMatchObject({ mmc: 9.8, lmc: 10.2, bonus: 0.3, allowed: 0.4, tolAtMmc: 0.1, tolAtLmc: 0.5, vc: 9.7, rc: 10.7, sizeOk: true });
  });
  it("핀 Ø9±0.2, Ø0.1Ⓜ: VC = 9.3, RC = 8.3", () => {
    const r = material("pin", sym(9, 0.2), 0.1, "MMC", 9.0);
    expect(r).toMatchObject({ mmc: 9.2, lmc: 8.8, bonus: 0.2, allowed: 0.3, vc: 9.3, rc: 8.3 });
  });
  it("LMC: 구멍은 작아질수록 보너스, VC = LMC + t", () => {
    const r = material("hole", sym(10, 0.2), 0.1, "LMC", 9.9);
    expect(r).toMatchObject({ bonus: 0.3, allowed: 0.4, vc: 10.3, rc: 9.3 });
  });
  it("RFS: 보너스 0, VC·RC 없음, 최악 경계만", () => {
    const r = material("hole", sym(10, 0.2), 0.1, "RFS", 10.1);
    expect(r).toMatchObject({ bonus: 0, allowed: 0.1, vc: null, rc: null, inner: 9.7, outer: 10.3 });
  });
  it("크기 불합격이면 보너스 0", () => expect(material("hole", sym(10, 0.2), 0.1, "MMC", 10.3)).toMatchObject({ sizeOk: false, bonus: 0 }));
});

describe("위치도 실측", () => {
  it("ΔX 0.03, ΔY 0.04 → Ø0.1", () => expect(measuredPosition(0.03, 0.04)).toBe(0.1));
  it("허용 Ø0.4 → 합격, 크기 불합격이면 불합격", () => {
    expect(evaluatePosition("hole", sym(10, 0.2), 0.1, "MMC", 10.1, { x: 0, y: 0 }, { x: 0.03, y: 0.04 }).pass).toBe(true);
    expect(evaluatePosition("hole", sym(10, 0.2), 0.1, "RFS", 10.1, { x: 0, y: 0 }, { x: 0.06, y: 0.08 }).pass).toBe(false);
    expect(evaluatePosition("hole", sym(10, 0.2), 0.1, "MMC", 10.25, { x: 0, y: 0 }, { x: 0, y: 0 }).pass).toBe(false);
  });
});

describe("수동 끼워맞춤", () => {
  it("25±0.021 / 25±0.007 → 중간, 최대 틈새 0.028, 최대 죔새 0.028", () => {
    const f = manualFit(sym(25, 0.021), sym(25, 0.007));
    expect(f).toMatchObject({ maxClearance: 0.028, minClearance: -0.028, type: "transition" });
  });
  it("헐거움", () => expect(manualFit({ nominal: 25, upper: 0.021, lower: 0 }, { nominal: 25, upper: -0.007, lower: -0.02 }).type).toBe("clearance"));
});
