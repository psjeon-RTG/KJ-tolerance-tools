import { describe, expect, it } from "vitest";
import { cellsOf, defaultFcf } from "../src/core/fcf";
import { layoutCells, placeNew } from "../src/core/layout";

const slide = { width: 960, height: 540 };

describe("layoutCells", () => {
  it("칸이 이어 붙고 전체 폭이 합과 같다", () => {
    const { boxes, width, height } = layoutCells(cellsOf(defaultFcf()), 12);
    expect(height).toBe(23);
    expect(boxes).toHaveLength(5);
    boxes.slice(1).forEach((b, i) => expect(b.left).toBe(boxes[i].left + boxes[i].width));
    expect(width).toBe(boxes[boxes.length - 1].left + boxes[boxes.length - 1].width);
    // 기호·데이텀 칸은 최소 정사각형
    expect(boxes[0].width).toBeGreaterThanOrEqual(height);
  });
  it("글자가 길면 칸이 넓어진다", () => {
    const short = layoutCells(cellsOf(defaultFcf()), 12).boxes[1].width;
    const long = layoutCells(cellsOf({ ...defaultFcf(), tolerance: "0.0125", extra: "25" }), 12).boxes[1].width;
    expect(long).toBeGreaterThan(short);
  });
});

describe("placeNew (여러 개 삽입 시 겹침 방지)", () => {
  const size = { width: 150, height: 23 };
  const opt = { start: { left: 100, top: 100 }, gap: 8, slide };
  it("빈 슬라이드는 기준점", () => {
    expect(placeNew(size, [], opt)).toMatchObject({ left: 100, top: 100 });
  });
  it("기존 기입틀이 있으면 아래로", () => {
    const first = placeNew(size, [], opt);
    const second = placeNew(size, [first], opt);
    const third = placeNew(size, [first, second], opt);
    expect(second.top).toBeGreaterThanOrEqual(first.top + first.height + 8);
    expect(third.top).toBeGreaterThan(second.top);
    expect(second.left).toBe(100);
  });
  it("아래가 꽉 차면 오른쪽 열로", () => {
    const existing = [];
    for (let top = 100; top < 540; top += 31) existing.push({ left: 100, top, ...size });
    const r = placeNew(size, existing, opt);
    expect(r.left).toBeGreaterThan(100 + size.width);
  });
});
