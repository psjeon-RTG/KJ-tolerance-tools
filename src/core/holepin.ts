/**
 * 홀/핀 간섭 검사(2개 구멍·2개 핀 조립, 패턴).
 * 최악 조건(worst case) 기준. 단위 mm.
 * - 치수공차(자유 이동): 두 핀이 각자 구멍 안에서 움직일 수 있으므로
 *   여유 = (최소 구멍 − 최대 핀) − 중심거리 최대 어긋남.
 * - 한쪽 벽 기준 조립: 벽에서 각 중심까지 위치가 정해지므로 쌍마다
 *   여유 = (최소 구멍 − 최대 핀)/2 − 그 쌍의 위치 최대 어긋남.
 * - GD&T(공통 데이텀 정렬, 기본 위치 일치): 구멍 내측 경계 − 핀 외측 경계.
 *   경계는 ASME Y14.5-2018 1.3 정의(실효 조건 VC·결과 조건) 기준 최악값.
 *   데이텀 이동(shift)·축 기울기는 제외.
 */
import { sizeMax, sizeMin, type Modifier, type SizeTol } from "./material";

const r6 = (v: number) => Math.round(v * 1e6) / 1e6;
const need = (ok: boolean, msg: string) => {
  if (!ok) throw new Error(msg);
};

export interface Range {
  min: number;
  max: number;
}
export function range(s: SizeTol): Range {
  need([s.nominal, s.upper, s.lower].every(Number.isFinite), "치수와 공차를 숫자로 입력하세요.");
  need(s.upper >= s.lower, "위 공차는 아래 공차보다 커야 합니다(부호 포함).");
  return { min: sizeMin(s), max: sizeMax(s) };
}
/** 두 위치의 최대 어긋남 */
export const mismatch = (a: Range, b: Range) => r6(Math.max(a.max - b.min, b.max - a.min));
/** 왼쪽·오른쪽 위치(Base Line)에서 중심거리 범위 */
export const spacing = (left: Range, right: Range): Range => ({ min: r6(right.min - left.max), max: r6(right.max - left.min) });
/** 연쇄 치수 합 */
export const chain = (a: Range, b: Range): Range => ({ min: r6(a.min + b.min), max: r6(a.max + b.max) });

/** 지름 틈새(최소 구멍 − 최대 핀) */
export function diaClearance(hole: SizeTol, pin: SizeTol) {
  const h = range(hole), p = range(pin);
  return { hMin: h.min, pMax: p.max, c: r6(h.min - p.max) };
}

export interface FreeResult {
  c: number;
  holeSpacing: Range;
  pinSpacing: Range;
  mismatch: number;
  /** 한쪽으로 몰았을 때 전체 여유(음수 = 간섭) */
  oneSide: number;
  /** 양쪽 균등 배분 여유 */
  bothSides: number;
}

/** 2구멍·2핀 자유 이동 조립. holeSpacing/pinSpacing 은 중심거리 범위 */
export function freeAssembly(hole: SizeTol, pin: SizeTol, holeSpacing: Range, pinSpacing: Range): FreeResult {
  const { c } = diaClearance(hole, pin);
  const m = mismatch(holeSpacing, pinSpacing);
  const oneSide = r6(c - m);
  return { c, holeSpacing, pinSpacing, mismatch: m, oneSide, bothSides: r6(oneSide / 2) };
}

/** Chain: 중심거리 직접 지정 */
export const chainFree = (hole: SizeTol, pin: SizeTol, holeDist: SizeTol, pinDist: SizeTol) =>
  freeAssembly(hole, pin, range(holeDist), range(pinDist));

/** Base Line: 기준면에서 왼쪽·오른쪽 중심 */
export const baseFree = (hole: SizeTol, pin: SizeTol, hL: SizeTol, hR: SizeTol, pL: SizeTol, pR: SizeTol) =>
  freeAssembly(hole, pin, spacing(range(hL), range(hR)), spacing(range(pL), range(pR)));

export interface WallPair {
  hole: Range;
  pin: Range;
  mismatch: number;
  margin: number;
}
export interface WallResult {
  c: number;
  pairs: WallPair[];
  worst: number;
}

/** 한쪽 벽 기준 조립: 각 쌍의 벽→중심 위치 범위 */
export function wallAssembly(hole: SizeTol, pin: SizeTol, holePos: Range[], pinPos: Range[]): WallResult {
  const { c } = diaClearance(hole, pin);
  const pairs = holePos.map((h, i) => {
    const m = mismatch(h, pinPos[i]);
    return { hole: h, pin: pinPos[i], mismatch: m, margin: r6(c / 2 - m) };
  });
  return { c, pairs, worst: Math.min(...pairs.map((p) => p.margin)) };
}

/** 벽→첫 중심 + 중심거리(Chain) */
export const chainWall = (hole: SizeTol, pin: SizeTol, hFirst: SizeTol, hDist: SizeTol, pFirst: SizeTol, pDist: SizeTol) =>
  wallAssembly(hole, pin, [range(hFirst), chain(range(hFirst), range(hDist))], [range(pFirst), chain(range(pFirst), range(pDist))]);

/** 벽→각 중심 직접(Base Line) */
export const baseWall = (hole: SizeTol, pin: SizeTol, hL: SizeTol, hR: SizeTol, pL: SizeTol, pR: SizeTol) =>
  wallAssembly(hole, pin, [range(hL), range(hR)], [range(pL), range(pR)]);

export interface GdtFeature {
  size: SizeTol;
  /** 위치도 지름 공차 */
  pos: number;
  mod: Modifier;
}
/**
 * 최악 경계.
 * 구멍(내측 경계): MMC·RFS = 최소 구멍 − t, LMC = 최소 구멍 − (t + 크기 공차 폭).
 * 핀(외측 경계):  MMC·RFS = 최대 핀 + t, LMC = 최대 핀 + (t + 크기 공차 폭).
 */
export function boundary(kind: "hole" | "pin", f: GdtFeature) {
  need(Number.isFinite(f.pos) && f.pos >= 0, "위치도 공차를 0 이상 숫자로 입력하세요.");
  const r = range(f.size);
  const width = r.max - r.min;
  const tMax = r6(f.pos + (f.mod === "LMC" ? width : 0));
  return kind === "hole" ? { tMax, b: r6(r.min - tMax) } : { tMax, b: r6(r.max + tMax) };
}

export interface GdtResult {
  holeBoundary: number;
  pinBoundary: number;
  holeTolMax: number;
  pinTolMax: number;
  /** 지름 기준 여유(편측) */
  oneSide: number;
  /** 반경 기준 여유(양측) */
  bothSides: number;
}
export function gdtAssembly(hole: GdtFeature, pin: GdtFeature): GdtResult {
  const h = boundary("hole", hole), p = boundary("pin", pin);
  const oneSide = r6(h.b - p.b);
  return { holeBoundary: h.b, pinBoundary: p.b, holeTolMax: h.tMax, pinTolMax: p.tMax, oneSide, bothSides: r6(oneSide / 2) };
}

/** 판정 문구 */
export const verdict = (v: number, ok = "여유", ng = "간섭") => (v > 0 ? ok : v < 0 ? ng : "경계 접촉");
