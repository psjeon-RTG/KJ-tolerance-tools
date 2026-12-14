import { describe, expect, it } from "vitest";
import { fixed, floating } from "../src/core/fastener";
import { sym } from "../src/core/material";

describe("Floating (T = H − F)", () => {
  it("Ø6.5±0.1, 볼트 Ø6 → Ø0.4 / Ø6.3±0.1 → Ø0.2 (DCS 화면 일치)", () => {
    expect(floating(sym(6.5, 0.1), 6).T).toBe(0.4);
    expect(floating(sym(6.3, 0.1), 6).T).toBe(0.2);
  });
});

describe("Fixed", () => {
  it("기본: 구멍 Ø10±0.2, 핀 Ø9±0.2, T1 0.3 → T2 0.3", () => {
    expect(fixed(sym(10, 0.2), sym(9, 0.2), 0.3)).toMatchObject({ H: 9.8, F: 9.2, total: 0.6, T2: 0.3 });
  });
  it("Ⓟ 사용: Ø6.5±0.1, M6(공차 0), T1 0.2, 판 20±0.2 → T2 0.2 Ⓟ20.2", () => {
    expect(fixed(sym(6.5, 0.1), sym(6, 0), 0.2, { kind: "projected", plate: sym(20, 0.2) })).toMatchObject({ T2: 0.2, projection: 20.2 });
  });
  it("Ⓟ 미사용: 깊이 10±0.2 → T2 0.039044 (DCS 일치)", () => {
    const r = fixed(sym(6.5, 0.1), sym(6, 0), 0.2, { kind: "noProjection", plate: sym(20, 0.2), depth: sym(10, 0.2) });
    expect(r).toMatchObject({ P: 20.2, D: 9.8, T2: 0.039044 });
  });
  it("직각도 Ø0.02 정밀화 → T2 0.117551 (DCS 일치)", () => {
    const r = fixed(sym(6.5, 0.1), sym(6, 0), 0.2, { kind: "perpendicularity", plate: sym(20, 0.2), depth: sym(10, 0.2), T3: 0.02 });
    expect(r.T2).toBe(0.117551);
    expect(r.warnings).toEqual([]);
  });
  it("경고: T1 > H − F, H ≤ F", () => {
    expect(fixed(sym(10, 0.2), sym(9, 0.2), 0.7).warnings.length).toBe(1);
    expect(fixed(sym(9, 0.1), sym(9, 0.1), 0).warnings[0]).toMatch(/H ≤ F/);
  });
});
