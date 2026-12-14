/** 기입틀 칸 크기 계산과 겹치지 않는 삽입 위치 계산(단위: pt). */
import type { Cell } from "./fcf";
import { isCircledGlyph } from "./symbols";

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** 글자 폭 근사(글자 크기 대비 비율) */
function charEm(ch: string): number {
  if (ch === " ") return 0.3;
  if (ch === "." || ch === ",") return 0.3;
  if (/[0-9]/.test(ch)) return 0.56;
  if (/[A-Z]/.test(ch)) return 0.66;
  if (ch === "Ø" || ch === "-") return 0.62;
  if (isCircledGlyph(ch)) return 1.0;
  return 1.0; // 기호류
}

export function textWidth(cell: Cell, fontSize: number): number {
  let w = 0;
  for (const r of cell.runs) for (const ch of r.text) w += charEm(ch) * fontSize * r.scale;
  return w;
}

export interface CellBox {
  role: Cell["role"];
  left: number;
  width: number;
}

/** 칸 높이 = 글자 크기 × 1.9, 기호·데이텀 칸은 최소 정사각형 */
export function layoutCells(cells: Cell[], fontSize: number): { boxes: CellBox[]; width: number; height: number } {
  const height = Math.round(fontSize * 1.9);
  const pad = fontSize * 0.7;
  let left = 0;
  const boxes = cells.map((c) => {
    const min = c.role === "tol" ? height * 1.6 : height;
    const width = Math.round(Math.max(min, textWidth(c, fontSize) + pad));
    const b = { role: c.role, left, width };
    left += width;
    return b;
  });
  return { boxes, width: left, height };
}

const overlaps = (a: Rect, b: Rect) =>
  a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height;

export interface PlaceOptions {
  /** 기준 위치(선택한 도형 아래 등) */
  start: { left: number; top: number };
  gap: number;
  slide: { width: number; height: number };
}

/**
 * 기존 도형과 겹치지 않는 위치를 찾는다: 기준점에서 아래로 내려가며 찾고,
 * 슬라이드 아래를 넘으면 오른쪽 열로 옮긴다. 끝까지 없으면 기준점.
 */
export function placeNew(size: { width: number; height: number }, existing: Rect[], opt: PlaceOptions): Rect {
  const stepY = size.height + opt.gap;
  const stepX = size.width + opt.gap * 2;
  for (let left = opt.start.left; left + size.width <= opt.slide.width; left += stepX) {
    for (let top = left === opt.start.left ? opt.start.top : opt.gap; top + size.height <= opt.slide.height; top += stepY) {
      const r = { left, top, width: size.width, height: size.height };
      if (!existing.some((e) => overlaps(r, { ...e, left: e.left - opt.gap / 2, top: e.top - opt.gap / 2, width: e.width + opt.gap, height: e.height + opt.gap })))
        return r;
    }
  }
  return { ...opt.start, ...size };
}
