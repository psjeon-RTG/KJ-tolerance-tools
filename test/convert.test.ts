import { describe, expect, it } from "vitest";
import { angleToLinear, circleToSquare, fromLimits, linearToAngle, squareToCircle, toDms, toSymmetric } from "../src/core/convert";

describe("공차 변환", () => {
  it("편측·비등가 → 양측 (DCS 화면 예와 일치)", () => {
    expect(toSymmetric(10, 0.2, -0.1)).toEqual({ mean: 10.05, tol: 0.15, max: 10.2, min: 9.9 });
    expect(toSymmetric(10, 0, -0.1)).toMatchObject({ mean: 9.95, tol: 0.05 });
    expect(() => toSymmetric(10, -0.1, 0.2)).toThrow();
  });
  it("한계 치수 → 양측", () => expect(fromLimits(20, 19.8)).toMatchObject({ mean: 19.9, tol: 0.1 }));
  it("사각형 ±1 → 내접 Ø2, 외접 Ø2.828427", () => {
    expect(squareToCircle(1)).toEqual({ inscribed: 2, circumscribed: 2.828427 });
    expect(squareToCircle(0.3, 0.4).circumscribed).toBe(1);
    expect(circleToSquare(2.828427)).toBeCloseTo(1, 5);
  });
});

describe("각도 ↔ 선형", () => {
  it("L=100, 1° → 1.745506 (tan)", () => expect(angleToLinear(100, 1)).toBe(1.745506));
  it("빗변 기준 sin", () => expect(angleToLinear(100, 30, "hypotenuse")).toBe(50));
  it("역변환", () => {
    expect(linearToAngle(100, 1.745506)).toBeCloseTo(1, 5);
    expect(linearToAngle(100, 50, "hypotenuse")).toBeCloseTo(30, 5);
  });
  it("범위", () => {
    expect(() => angleToLinear(100, 90)).toThrow();
    expect(() => linearToAngle(10, 20, "hypotenuse")).toThrow();
  });
  it("도분초", () => expect(toDms(1.5)).toBe("1° 30′ 0″"));
});
