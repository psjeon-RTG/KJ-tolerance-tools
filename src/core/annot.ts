/**
 * 데이텀 형체 기호·데이텀 타겟 기호의 도형 구성(순수 계산).
 * PowerPoint 도형으로 바꾸기 쉬운 기본 요소(primitive) 목록을 만든다.
 * - 문자는 방향과 관계없이 항상 수평
 * - 좌표 단위 pt, 결과는 (0,0) 기준으로 옮겨 둔다
 */

export type Dir = "UL" | "U" | "UR" | "L" | "R" | "DL" | "D" | "DR";
export const DIRS: Dir[] = ["UL", "U", "UR", "L", "R", "DL", "D", "DR"];
export const DIR_NAME: Record<Dir, string> = {
  UL: "왼쪽 위", U: "위", UR: "오른쪽 위", L: "왼쪽", R: "오른쪽", DL: "왼쪽 아래", D: "아래", DR: "오른쪽 아래",
};

const SIGN: Record<Dir, [number, number]> = {
  UL: [-1, -1], U: [0, -1], UR: [1, -1], L: [-1, 0], R: [1, 0], DL: [-1, 1], D: [0, 1], DR: [1, 1],
};
/** 화면 좌표(y 아래)에서 '위' 방향을 시계 방향으로 몇 도 돌리면 이 방향인지 */
const ANGLE: Record<Dir, number> = { U: 0, UR: 45, R: 90, DR: 135, D: 180, DL: 225, L: 270, UL: 315 };

export const unit = (d: Dir): [number, number] => {
  const [x, y] = SIGN[d];
  const n = Math.hypot(x, y);
  return [x / n, y / n];
};
export const opposite = (d: Dir): Dir => (Object.keys(SIGN) as Dir[]).find((k) => SIGN[k][0] === -SIGN[d][0] && SIGN[k][1] === -SIGN[d][1])!;

export type Prim =
  | { type: "rect"; name: string; x: number; y: number; w: number; h: number; fill: string; stroke: boolean; text?: string }
  | { type: "ellipse"; name: string; x: number; y: number; w: number; h: number }
  | { type: "text"; name: string; x: number; y: number; w: number; h: number; text: string }
  | { type: "line"; name: string; x1: number; y1: number; x2: number; y2: number; dashed: boolean }
  /** apex: 꼭짓점이 향하는 방향. (cx,cy) 는 회전 전 외곽 상자 중심 */
  | { type: "triangle"; name: string; cx: number; cy: number; w: number; h: number; apex: Dir; filled: boolean }
  | { type: "dot"; name: string; cx: number; cy: number; r: number };

export const LINE_W = 0.75;

/** 이 요소를 그리는 데 도형 회전(PowerPointApi 1.10)이 필요한지 */
export function needsRotation(p: Prim): boolean {
  if (p.type === "triangle") return p.apex !== "U" && p.apex !== "D";
  if (p.type === "line") {
    const dx = p.x2 - p.x1;
    const dy = p.y2 - p.y1;
    // 선은 모두 가는 사각형으로 그리므로(선 도형은 사용자 기본 화살표가 붙을 수 있음) 대각선은 회전 필요
    return dx !== 0 && dy !== 0;
  }
  return false;
}

/** 선 → 가는 사각형 조각(중심·길이·각도°, 시계 방향). 점선은 조각 여러 개 */
export function lineBars(p: Extract<Prim, { type: "line" }>, dash = 3, gap = 2): { cx: number; cy: number; len: number; angle: number }[] {
  const dx = p.x2 - p.x1, dy = p.y2 - p.y1;
  const L = Math.hypot(dx, dy);
  if (L === 0) return [];
  const ux = dx / L, uy = dy / L;
  let angle = Math.round(((Math.atan2(dy, dx) * 180) / Math.PI) * 100) / 100;
  if (angle < 0) angle += 360;
  const seg = (a: number, b: number) => ({ cx: p.x1 + (ux * (a + b)) / 2, cy: p.y1 + (uy * (a + b)) / 2, len: b - a, angle });
  if (!p.dashed) return [seg(0, L)];
  const out: ReturnType<typeof seg>[] = [];
  for (let a = 0; a < L; a += dash + gap) out.push(seg(a, Math.min(a + dash, L)));
  return out;
}

export const rotationFor = (apex: Dir) => ANGLE[apex];

/** 요소들의 외곽 상자 */
export function bounds(prims: Prim[]): { x: number; y: number; w: number; h: number } {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (x: number, y: number) => {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  };
  for (const p of prims) {
    if (p.type === "line") { add(p.x1, p.y1); add(p.x2, p.y2); }
    else if (p.type === "dot") { add(p.cx - p.r, p.cy - p.r); add(p.cx + p.r, p.cy + p.r); }
    else if (p.type === "triangle") {
      const r = Math.max(p.w, p.h) / 2;
      add(p.cx - r, p.cy - r); add(p.cx + r, p.cy + r);
    } else { add(p.x, p.y); add(p.x + p.w, p.y + p.h); }
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** (0,0) 기준으로 이동 */
export function normalize(prims: Prim[]): { prims: Prim[]; width: number; height: number } {
  const b = bounds(prims);
  const dx = -b.x, dy = -b.y;
  const out = prims.map((p): Prim => {
    switch (p.type) {
      case "line": return { ...p, x1: p.x1 + dx, y1: p.y1 + dy, x2: p.x2 + dx, y2: p.y2 + dy };
      case "dot":
      case "triangle": return { ...p, cx: p.cx + dx, cy: p.cy + dy };
      default: return { ...p, x: p.x + dx, y: p.y + dy };
    }
  });
  return { prims: out, width: b.w, height: b.h };
}

const r2 = (v: number) => Math.round(v * 100) / 100;

// ───────────── 데이텀 형체 기호 ─────────────

export interface DatumFeatureGeom {
  letter: string;
  /** 삼각형이 네모 기준으로 놓이는 방향 */
  dir: Dir;
  /** 연결선 길이(pt) */
  leader: number;
  filled: boolean;
}

/**
 * 네모(문자) → 연결선 → 삼각형. 삼각형 밑변이 대상 면에 닿고 꼭짓점은 네모 쪽을 향한다.
 * 대각선 방향이면 연결선이 네모 모서리에서 시작.
 */
export function datumFeaturePrims(g: DatumFeatureGeom, fontSize: number): Prim[] {
  const f = fontSize;
  const s = Math.round(f * 2);
  const [sx, sy] = SIGN[g.dir];
  const [ux, uy] = unit(g.dir);
  const tw = Math.round(f * 1.2);
  const th = Math.round(f * 1.0);
  const start = [sx * s / 2, sy * s / 2];
  const end = [start[0] + ux * g.leader, start[1] + uy * g.leader];
  const prims: Prim[] = [
    { type: "rect", name: "KJ_DATUM:box", x: -s / 2, y: -s / 2, w: s, h: s, fill: "#FFFFFF", stroke: true, text: g.letter.trim() },
  ];
  if (g.leader > 0) prims.push({ type: "line", name: "KJ_DATUM:line", x1: r2(start[0]), y1: r2(start[1]), x2: r2(end[0]), y2: r2(end[1]), dashed: false });
  prims.push({
    type: "triangle", name: "KJ_DATUM:triangle",
    cx: r2(end[0] + ux * th / 2), cy: r2(end[1] + uy * th / 2), w: tw, h: th,
    apex: opposite(g.dir), filled: g.filled,
  });
  return prims;
}

// ───────────── 데이텀 타겟 기호 ─────────────

export type TargetEnd = "none" | "dot" | "arrow";

export interface DatumTargetGeom {
  /** 타겟 영역 크기(위 칸). 예: "Ø6". 비우면 위 칸 빈칸 */
  sizeText: string;
  /** 아래 칸. 예: "A1" */
  label: string;
  /** 연결선이 원에서 나가는 방향 */
  dir: Dir;
  leader: number;
  dashed: boolean;
  end: TargetEnd;
}

/** 원(가로선으로 위·아래 나눔) + 연결선 + 끝단 */
export function datumTargetPrims(g: DatumTargetGeom, fontSize: number): Prim[] {
  const f = fontSize;
  const textW = Math.max(g.sizeText.length, g.label.length) * f * 0.62;
  const D = Math.round(Math.max(f * 2.8, textW + f * 1.2));
  const rr = D / 2;
  const [ux, uy] = unit(g.dir);
  const prims: Prim[] = [
    { type: "ellipse", name: "KJ_DTGT:circle", x: -rr, y: -rr, w: D, h: D },
    { type: "line", name: "KJ_DTGT:divider", x1: -rr, y1: 0, x2: rr, y2: 0, dashed: false },
    { type: "text", name: "KJ_DTGT:size", x: -rr, y: -rr + D * 0.08, w: D, h: rr - D * 0.08, text: g.sizeText.trim() },
    { type: "text", name: "KJ_DTGT:label", x: -rr, y: 0, w: D, h: rr - D * 0.08, text: g.label.trim() },
  ];
  const start = [ux * rr, uy * rr];
  const end = [start[0] + ux * g.leader, start[1] + uy * g.leader];
  if (g.leader > 0)
    prims.push({ type: "line", name: "KJ_DTGT:line", x1: r2(start[0]), y1: r2(start[1]), x2: r2(end[0]), y2: r2(end[1]), dashed: g.dashed });
  if (g.end === "dot") prims.push({ type: "dot", name: "KJ_DTGT:dot", cx: r2(end[0]), cy: r2(end[1]), r: Math.max(1.5, f * 0.2) });
  if (g.end === "arrow") {
    const aw = Math.round(f * 0.6);
    const ah = Math.round(f * 0.8);
    prims.push({ type: "triangle", name: "KJ_DTGT:arrow", cx: r2(end[0] - ux * ah / 2), cy: r2(end[1] - uy * ah / 2), w: aw, h: ah, apex: g.dir, filled: true });
  }
  return prims;
}
