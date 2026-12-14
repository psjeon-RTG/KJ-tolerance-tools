/**
 * 재료조건(MMC/LMC/RFS) 보너스 공차, 경계(VC/RC), 위치도 실측 평가, 수동 끼워맞춤.
 * 근거: ASME Y14.5-2018 1.3(정의: MMC, LMC, virtual condition, resultant condition), 7.3(보너스),
 *       위치도 직경 공차역에서 실측 위치도 = 2·√(ΔX² + ΔY²).
 * 단위 mm.
 */
import type { FitType } from "./iso286";

const r6 = (v: number) => Math.round(v * 1e6) / 1e6;
const need = (ok: boolean, msg: string) => {
  if (!ok) throw new Error(msg);
};

export type Feature = "hole" | "pin";
export type Modifier = "MMC" | "LMC" | "RFS";

/** 크기 공차. 예: 10 +0.2/−0.2 */
export interface SizeTol {
  nominal: number;
  upper: number;
  lower: number;
}
export const sym = (nominal: number, t: number): SizeTol => ({ nominal, upper: t, lower: -t });
export const sizeMax = (s: SizeTol) => r6(s.nominal + s.upper);
export const sizeMin = (s: SizeTol) => r6(s.nominal + s.lower);

function checkSize(s: SizeTol) {
  need([s.nominal, s.upper, s.lower].every(Number.isFinite), "크기와 공차를 숫자로 입력하세요.");
  need(s.upper >= s.lower, "위 공차는 아래 공차보다 커야 합니다(부호 포함).");
}

/** MMC·LMC 크기 */
export function mmcLmc(f: Feature, s: SizeTol) {
  checkSize(s);
  return f === "hole" ? { mmc: sizeMin(s), lmc: sizeMax(s) } : { mmc: sizeMax(s), lmc: sizeMin(s) };
}

/** 실제 크기에서의 보너스 */
export function bonus(f: Feature, s: SizeTol, mod: Modifier, actual: number): number {
  const { mmc, lmc } = mmcLmc(f, s);
  if (mod === "RFS") return 0;
  const from = mod === "MMC" ? mmc : lmc;
  // 구멍: MMC에서 커질수록, LMC에서 작아질수록 / 핀: 반대
  const sign = (f === "hole") === (mod === "MMC") ? 1 : -1;
  return r6(Math.max(0, sign * (actual - from)));
}

export interface MaterialResult {
  mmc: number;
  lmc: number;
  /** 실제 크기 판정 */
  sizeOk: boolean;
  bonus: number;
  /** 실제 크기에서 허용되는 기하공차 */
  allowed: number;
  tolAtMmc: number;
  tolAtLmc: number;
  /** 실효 조건(VC). RFS 이면 null */
  vc: number | null;
  /** 결과 조건(RC). RFS 이면 null */
  rc: number | null;
  /** 최악 내측·외측 경계 */
  inner: number;
  outer: number;
}

export function material(f: Feature, s: SizeTol, geoTol: number, mod: Modifier, actual: number): MaterialResult {
  need(geoTol >= 0, "기하공차는 0 이상으로 입력하세요.");
  need(Number.isFinite(actual), "실제 크기를 입력하세요.");
  const { mmc, lmc } = mmcLmc(f, s);
  const span = r6(Math.abs(lmc - mmc));
  const tolAtMmc = mod === "LMC" ? r6(geoTol + span) : geoTol;
  const tolAtLmc = mod === "MMC" ? r6(geoTol + span) : geoTol;
  const sizeOk = actual >= sizeMin(s) - 1e-9 && actual <= sizeMax(s) + 1e-9;
  const b = sizeOk ? bonus(f, s, mod, actual) : 0;
  // 구멍: 내측 = MMC − 그때 공차, 외측 = LMC + 그때 공차 / 핀: 외측 = MMC + 공차, 내측 = LMC − 공차
  const inner = f === "hole" ? r6(mmc - tolAtMmc) : r6(lmc - tolAtLmc);
  const outer = f === "hole" ? r6(lmc + tolAtLmc) : r6(mmc + tolAtMmc);
  const mmcSide = f === "hole" ? inner : outer;
  const lmcSide = f === "hole" ? outer : inner;
  return {
    mmc, lmc, sizeOk, bonus: b, allowed: r6(geoTol + b), tolAtMmc, tolAtLmc,
    vc: mod === "MMC" ? mmcSide : mod === "LMC" ? lmcSide : null,
    rc: mod === "MMC" ? lmcSide : mod === "LMC" ? mmcSide : null,
    inner, outer,
  };
}

/** 실측 위치도(직경 공차역) = 2·√(ΔX² + ΔY²) */
export function measuredPosition(dx: number, dy: number): number {
  need(Number.isFinite(dx) && Number.isFinite(dy), "ΔX, ΔY를 숫자로 입력하세요.");
  return r6(2 * Math.hypot(dx, dy));
}

export interface PositionEval extends MaterialResult {
  dx: number;
  dy: number;
  measured: number;
  pass: boolean;
}

export function evaluatePosition(
  f: Feature, s: SizeTol, geoTol: number, mod: Modifier, actual: number,
  basic: { x: number; y: number }, measured: { x: number; y: number },
): PositionEval {
  const m = material(f, s, geoTol, mod, actual);
  const dx = r6(measured.x - basic.x), dy = r6(measured.y - basic.y);
  const pos = measuredPosition(dx, dy);
  return { ...m, dx, dy, measured: pos, pass: m.sizeOk && pos <= m.allowed + 1e-9 };
}

export interface ManualFit {
  hole: { max: number; min: number };
  shaft: { max: number; min: number };
  /** 최대 틈새 = 최대 구멍 − 최소 축 (음수면 최소 죔새) */
  maxClearance: number;
  /** 최소 틈새 = 최소 구멍 − 최대 축 (음수면 최대 죔새) */
  minClearance: number;
  type: FitType;
}

/** 수동 끼워맞춤(치수·공차 직접 입력) */
export function manualFit(hole: SizeTol, shaft: SizeTol): ManualFit {
  checkSize(hole);
  checkSize(shaft);
  const h = { max: sizeMax(hole), min: sizeMin(hole) }, s = { max: sizeMax(shaft), min: sizeMin(shaft) };
  const maxClearance = r6(h.max - s.min), minClearance = r6(h.min - s.max);
  const type: FitType = minClearance >= 0 ? "clearance" : maxClearance <= 0 ? "interference" : "transition";
  return { hole: h, shaft: s, maxClearance, minClearance, type };
}
