import { describe, expect, it } from "vitest";
import { circleFontSize, layoutNumberCircles, MM_TO_PT } from "../src/core/numberCircles";

const slide = { width: 960, height: 540 };

describe("layoutNumberCircles", () => {
  it("1부터 개수만큼 오름차순, 지름 8 mm = 가로·세로 22.68 pt", () => {
    const c = layoutNumberCircles(5, 8, slide);
    expect(c.map((x) => x.n)).toEqual([1, 2, 3, 4, 5]);
    c.forEach((x) => expect(x.size).toBeCloseTo(8 * MM_TO_PT, 2));
    expect(c[0].fontSize).toBe(11);
  });
  it("10개 넘으면 다음 줄, 전체가 슬라이드 가운데", () => {
    const c = layoutNumberCircles(12, 8, slide);
    expect(c[10].top).toBeGreaterThan(c[9].top);
    expect(c[10].left).toBe(c[0].left);
    const right = c[9].left + c[9].size;
    expect(c[0].left + right).toBeCloseTo(slide.width, 1);
    const bottom = c[11].top + c[11].size;
    expect(c[0].top + bottom).toBeCloseTo(slide.height, 1);
  });
  it("잘못된 입력은 오류", () => {
    expect(() => layoutNumberCircles(0, 8, slide)).toThrow();
    expect(() => layoutNumberCircles(201, 8, slide)).toThrow();
    expect(() => layoutNumberCircles(3, 1, slide)).toThrow();
  });
  it("3자리는 글자를 줄임", () => {
    expect(circleFontSize(22.68, 3)).toBeLessThan(circleFontSize(22.68, 2));
  });
});
