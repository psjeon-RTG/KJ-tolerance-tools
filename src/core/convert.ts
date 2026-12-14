/** 공차 표기 변환·각도 변환. 단위 mm, 도(°). */

const r6 = (v: number) => Math.round(v * 1e6) / 1e6;
const need = (ok: boolean, msg: string) => {
  if (!ok) throw new Error(msg);
};

export interface Symmetric {
  /** 중앙값(양측 공차의 기준 치수) */
  mean: number;
  /** ± 공차 */
  tol: number;
  max: number;
  min: number;
}

/** 편측·비등가 공차 → 양측 등가 공차. 예: 10 +0.2/−0.1 → 10.05 ± 0.15 */
export function toSymmetric(nominal: number, upper: number, lower: number): Symmetric {
  need([nominal, upper, lower].every(Number.isFinite), "숫자를 입력하세요.");
  need(upper >= lower, "위 공차는 아래 공차보다 커야 합니다(부호 포함).");
  return fromLimits(nominal + upper, nominal + lower);
}

/** 한계 치수 → 양측 공차. 예: 20 / 19.8 → 19.9 ± 0.1 */
export function fromLimits(max: number, min: number): Symmetric {
  need(Number.isFinite(max) && Number.isFinite(min), "숫자를 입력하세요.");
  need(max >= min, "상한 치수가 하한 치수보다 커야 합니다.");
  return { mean: r6((max + min) / 2), tol: r6((max - min) / 2), max: r6(max), min: r6(min) };
}

/**
 * 좌표(±) 사각형 공차역 → 원형(직경) 공차역.
 * 내접원 Ø = 2t (사각형 안에 들어가는 원: 보수적),
 * 외접원 Ø = 2t·√2 (사각형 꼭짓점까지 포함: 사각형 공차역과 같은 최대 허용 편차)
 */
export function squareToCircle(tol: number, tolY = tol) {
  need(tol > 0 && tolY > 0, "공차는 0보다 커야 합니다.");
  return { inscribed: r6(2 * Math.min(tol, tolY)), circumscribed: r6(2 * Math.hypot(tol, tolY)) };
}

/** 원형(직경) 공차역 → 그 원에 내접하는 정사각형의 ± 공차 */
export const circleToSquare = (dia: number) => {
  need(dia > 0, "직경 공차는 0보다 커야 합니다.");
  return r6(dia / 2 / Math.SQRT2);
};

export type LengthBase = "adjacent" | "hypotenuse";

/** 각도 → 선형 변위. adjacent: d = L·tanθ (L 수평 길이), hypotenuse: d = L·sinθ (L 빗변 길이) */
export function angleToLinear(L: number, deg: number, base: LengthBase = "adjacent"): number {
  need(L > 0, "길이는 0보다 커야 합니다.");
  need(Math.abs(deg) < 90, "각도는 −90° < θ < 90° 범위로 입력하세요.");
  const t = (deg * Math.PI) / 180;
  return r6(base === "adjacent" ? L * Math.tan(t) : L * Math.sin(t));
}

/** 선형 변위 → 각도(°). adjacent: θ = atan(d/L), hypotenuse: θ = asin(d/L) */
export function linearToAngle(L: number, d: number, base: LengthBase = "adjacent"): number {
  need(L > 0, "길이는 0보다 커야 합니다.");
  if (base === "hypotenuse") need(Math.abs(d) <= L, "빗변 기준에서 변위는 길이보다 클 수 없습니다.");
  const t = base === "adjacent" ? Math.atan(d / L) : Math.asin(d / L);
  return r6((t * 180) / Math.PI);
}

/** 도 ↔ 도·분·초 표기 */
export function toDms(deg: number): string {
  const sign = deg < 0 ? "−" : "";
  let s = Math.round(Math.abs(deg) * 3600 * 100) / 100;
  const d = Math.floor(s / 3600);
  s -= d * 3600;
  const m = Math.floor(s / 60);
  s = Math.round((s - m * 60) * 100) / 100;
  return `${sign}${d}° ${m}′ ${s}″`;
}
