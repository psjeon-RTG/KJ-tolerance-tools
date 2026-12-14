import { describe, expect, it } from "vitest";
import { computeStack, stackTemplate } from "../src/core/stack";

describe("누적공차", () => {
  const rows = [
    { dir: 1 as const, nominal: 50, tol: 0.1 },
    { dir: -1 as const, nominal: 20, tol: 0.05 },
    { dir: -1 as const, nominal: 29, tol: 0.05 },
  ];
  it("WC / RSS / RSS×1.5", () => {
    const r = computeStack(rows);
    expect(r.lines[0]).toEqual({ method: "Worst Case", nominal: 1, tol: 0.2, max: 1.2, min: 0.8, width: 0.4 });
    expect(r.lines[1].tol).toBeCloseTo(Math.sqrt(0.015), 6);
    expect(r.lines[2].tol).toBeCloseTo(1.5 * Math.sqrt(0.015), 6);
  });
  it("양식: 머리행 + n행 + 합계 + 빈 행 + 결과 4행, 7열", () => {
    const t = stackTemplate(13);
    expect(t.length).toBe(1 + 13 + 1 + 1 + 4);
    expect(t.every((r) => r.length === 7)).toBe(true);
    expect(t[14][2]).toBe("=SUM(R[-13]C:R[-1]C)");
  });
  it("양식 수식 참조 위치 검사(행·열 오프셋을 직접 따라감)", () => {
    const n = 5, t = stackTemplate(n);
    const sumRow = 1 + n; // 0부터
    const wcRow = sumRow + 3;
    // WC 행 B열(1) 수식의 R[-3]C[1] → (sumRow, 2)=치수(+) 합계, R[-3]C[2] → (sumRow, 3)=치수(−) 합계
    expect(wcRow - 3).toBe(sumRow);
    expect(String(t[wcRow][1])).toContain("R[-3]C[1]-R[-3]C[2]");
    // WC 행 C열(2): R[-3]C[2] → (sumRow, 4)=공차 합계
    expect(String(t[wcRow][2])).toContain("R[-3]C[2]");
    // RSS 행 C열(2): R[-4]C[3] → (sumRow, 5)=공차² 합계
    expect(String(t[wcRow + 1][2])).toContain("SQRT(R[-4]C[3])");
    expect(String(t[wcRow + 2][2])).toContain("1.5*SQRT(R[-5]C[3])");
  });
  it("입력 오류", () => expect(() => computeStack([{ dir: 1, nominal: 1, tol: -1 }])).toThrow());
});
