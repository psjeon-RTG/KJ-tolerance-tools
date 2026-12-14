/** 기입틀·데이텀 기호의 도형 배치 계산과 겹치지 않는 삽입 위치 계산(단위: pt). */
import { allCells, type Cell, type CellRole, type FcfData, type GlyphScale } from "./fcf";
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
  if (ch === "." || ch === "," || ch === "/") return 0.32;
  if (/[0-9]/.test(ch)) return 0.56;
  if (/[A-Z]/.test(ch)) return 0.66;
  if (/[a-z]/.test(ch)) return 0.52;
  if ("Ø±+-".includes(ch)) return 0.62;
  if (isCircledGlyph(ch)) return 1.0;
  return 1.0; // 기호류·한글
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

/** 1행 칸 배치(하위 호환·테스트용). 칸 높이 = 글자 크기 × 1.9 */
export function layoutCells(cells: Cell[], fontSize: number): { boxes: CellBox[]; width: number; height: number } {
  const height = rowHeight(fontSize);
  let left = 0;
  const boxes = cells.map((c) => {
    const width = cellWidth(c, fontSize, height);
    const b = { role: c.role, left, width };
    left += width;
    return b;
  });
  return { boxes, width: left, height };
}

export const rowHeight = (f: number) => Math.round(f * 1.9);
const lineHeight = (f: number) => Math.round(f * 1.6);

function cellWidth(c: Cell, f: number, h: number): number {
  const min = c.role === "tol" || c.role === "tol2" ? h * 1.6 : h;
  return Math.round(Math.max(min, textWidth(c, f) + f * 0.7));
}

/** 그릴 요소: 테두리 있는 칸(cell) 또는 테두리 없는 글자 상자(text) */
export interface Item extends Rect {
  role: CellRole;
  kind: "cell" | "text";
  cell: Cell;
}

const SYM: CellRole[] = ["sym", "sym2"];

/**
 * 기입틀 전체 배치. 원점(0,0) 기준 상대 좌표.
 * - 위: 앞 주석·크기 치수·뒤 주석 한 줄
 * - 가운데: 기입틀 1~2행(열 폭은 두 행 중 넓은 쪽에 맞춤)
 * - 오른쪽·아래: 주석
 */
export function layoutFcf(d: FcfData, fontSize: number, scale: GlyphScale): { items: Item[]; width: number; height: number } {
  const f = fontSize;
  const h = rowHeight(f);
  const lh = lineHeight(f);
  const cells = allCells(d, scale);
  const get = (r: CellRole) => cells.find((c) => c.role === r);
  const items: Item[] = [];

  const top = get("top");
  const y0 = top ? lh : 0;

  const row1 = cells.filter((c) => ["sym", "tol", "d1", "d2", "d3"].includes(c.role));
  const row2 = cells.filter((c) => ["sym2", "tol2", "e1", "e2", "e3"].includes(c.role));
  const two = d.structure !== "single" && row2.length > 0;

  let x0 = 0;
  let r1 = row1;
  if (d.structure === "composite" && two) {
    // 기호 칸 하나가 두 행을 차지
    const sym = row1[0];
    const w = cellWidth(sym, f, h);
    items.push({ role: sym.role, kind: "cell", cell: sym, left: 0, top: y0, width: w, height: h * 2 });
    x0 = w;
    r1 = row1.slice(1);
  }
  // 열 폭: 같은 순번 칸끼리 최대값
  const rows = two ? [r1, row2] : [r1];
  const ncol = Math.max(...rows.map((r) => r.length));
  const colW = Array.from({ length: ncol }, (_, i) =>
    Math.max(...rows.map((r) => (r[i] ? cellWidth(r[i], f, h) : 0))),
  );
  // 기호 칸은 정사각형 유지(twoSingle 첫 열)
  rows.forEach((r, ri) => {
    let x = x0;
    r.forEach((c, i) => {
      const w = SYM.includes(c.role) ? Math.max(h, cellWidth(c, f, h), colW[i]) : colW[i];
      items.push({ role: c.role, kind: "cell", cell: c, left: x, top: y0 + ri * h, width: w, height: h });
      x += w;
    });
  });
  const frameW = Math.max(...items.map((it) => it.left + it.width));
  const frameBottom = y0 + (two ? 2 : 1) * h;

  if (top) items.push({ role: "top", kind: "text", cell: top, left: 0, top: 0, width: Math.max(frameW, Math.round(textWidth(top, f) + f)), height: lh });
  const right = get("right");
  if (right)
    items.push({ role: "right", kind: "text", cell: right, left: frameW + Math.round(f * 0.4), top: y0, width: Math.round(textWidth(right, f) + f), height: h });
  const bottom = get("bottom");
  if (bottom)
    items.push({ role: "bottom", kind: "text", cell: bottom, left: 0, top: frameBottom, width: Math.max(frameW, Math.round(textWidth(bottom, f) + f)), height: lh });

  const width = Math.max(...items.map((it) => it.left + it.width));
  const height = Math.max(...items.map((it) => it.top + it.height));
  return { items, width, height };
}

/** 데이텀 피처 기호 배치: 위 네모(문자) → 지시선 → 아래 삼각형(밑변이 대상 면에 닿음) */
export function layoutDatumSymbol(fontSize: number): {
  box: Rect;
  line: { x: number; y1: number; y2: number };
  triangle: Rect;
  width: number;
  height: number;
} {
  const f = fontSize;
  const s = Math.round(f * 2);
  const lineLen = Math.round(f * 1.4);
  const tw = Math.round(f * 1.2);
  const th = Math.round(f * 1.0);
  const width = Math.max(s, tw);
  const cx = width / 2;
  return {
    box: { left: cx - s / 2, top: 0, width: s, height: s },
    line: { x: cx, y1: s, y2: s + lineLen },
    triangle: { left: cx - tw / 2, top: s + lineLen, width: tw, height: th },
    width,
    height: s + lineLen + th,
  };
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
  const g = opt.gap / 2;
  const grown = existing.map((e) => ({ left: e.left - g, top: e.top - g, width: e.width + opt.gap, height: e.height + opt.gap }));
  for (let left = opt.start.left; left + size.width <= opt.slide.width; left += stepX) {
    for (let top = left === opt.start.left ? opt.start.top : opt.gap; top + size.height <= opt.slide.height; top += stepY) {
      const r = { left, top, width: size.width, height: size.height };
      if (!grown.some((e) => overlaps(r, e))) return r;
    }
  }
  return { ...opt.start, ...size };
}
