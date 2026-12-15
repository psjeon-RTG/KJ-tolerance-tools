import { describe, expect, it } from "vitest";
import { computeStack } from "../src/core/stack";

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
  it("입력 오류", () => expect(() => computeStack([{ dir: 1, nominal: 1, tol: -1 }])).toThrow());
});
