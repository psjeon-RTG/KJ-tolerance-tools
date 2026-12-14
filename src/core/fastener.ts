/**
 * 체결부 위치도 공식(MMC 기준). 근거: ASME Y14.5-2018 비필수 부록 B(Formulas for Positional Tolerancing).
 *  H: 구멍 MMC(최소 지름), F: 체결구 MMC(최대 지름), T: 위치도(직경)
 *  - Floating: T = H − F (각 부품)
 *  - Fixed:    T1 + T2 = H − F
 *  - Fixed, 돌출 공차역 미사용: T1 + T2·(1 + 2P/D) = H − F
 *  - Fixed, 직각도 정밀화:      T1 + T2 + 2P·T3/D = H − F
 *  P: 상대 부품 최대 두께(체결구 돌출 높이), D: 나사·핀 최소 체결 깊이, T3: 직각도(직경)
 * 단위 mm. 결과 음수면 조립 불가.
 */
import { mmcLmc, sizeMax, sizeMin, type SizeTol } from "./material";

const r6 = (v: number) => Math.round(v * 1e6) / 1e6;
const need = (ok: boolean, msg: string) => {
  if (!ok) throw new Error(msg);
};

export interface FloatingResult {
  H: number;
  F: number;
  T: number;
}

/** Floating: 각 부품 구멍의 위치도 T = H − F */
export function floating(hole: SizeTol, fastenerMax: number): FloatingResult {
  const H = mmcLmc("hole", hole).mmc;
  need(fastenerMax > 0, "체결구 최대 지름을 입력하세요.");
  return { H, F: fastenerMax, T: r6(H - fastenerMax) };
}

export interface FixedResult {
  H: number;
  F: number;
  /** H − F: 두 부품이 나눠 쓸 수 있는 전체 */
  total: number;
  T1: number;
  /** 고정 체결구(핀·나사) 쪽 위치도 */
  T2: number;
  /** 돌출 공차역 높이(Ⓟ) */
  projection?: number;
  P?: number;
  D?: number;
  T3?: number;
  formula: string;
  warnings: string[];
}

export type FixedMode =
  | { kind: "basic" }
  | { kind: "projected"; plate: SizeTol }
  | { kind: "noProjection"; plate: SizeTol; depth: SizeTol }
  | { kind: "perpendicularity"; plate: SizeTol; depth: SizeTol; T3: number };

/** Fixed: T1(구멍 쪽 배분)을 주면 T2(고정 체결구 쪽)를 구한다 */
export function fixed(hole: SizeTol, fastener: SizeTol, T1: number, mode: FixedMode = { kind: "basic" }): FixedResult {
  const H = mmcLmc("hole", hole).mmc;
  const F = mmcLmc("pin", fastener).mmc;
  const total = r6(H - F);
  need(T1 >= 0, "구멍 T1 배분 값은 0 이상으로 입력하세요.");
  const warnings: string[] = [];
  if (total <= 0) warnings.push("H ≤ F: MMC에서 체결구가 구멍에 들어가지 않습니다.");
  if (T1 > total) warnings.push("T1 배분 값이 H − F보다 큽니다. T2가 음수가 됩니다.");
  const rest = total - T1;
  switch (mode.kind) {
    case "basic":
      return { H, F, total, T1, T2: r6(rest), formula: "T2 = H − F − T1", warnings };
    case "projected": {
      const P = sizeMax(mode.plate);
      return { H, F, total, T1, T2: r6(rest), projection: P, P, formula: "T2 = H − F − T1, 돌출 공차역 높이 = 상대 부품 최대 두께", warnings };
    }
    case "noProjection": {
      const P = sizeMax(mode.plate), D = sizeMin(mode.depth);
      need(D > 0, "체결 깊이 D는 0보다 커야 합니다.");
      return { H, F, total, T1, T2: r6(rest / (1 + (2 * P) / D)), P, D, formula: "T2 = (H − F − T1) / (1 + 2P/D)", warnings };
    }
    case "perpendicularity": {
      const P = sizeMax(mode.plate), D = sizeMin(mode.depth);
      need(D > 0, "체결 깊이 D는 0보다 커야 합니다.");
      need(mode.T3 >= 0, "직각도는 0 이상으로 입력하세요.");
      const T2 = r6(rest - (2 * P * mode.T3) / D);
      if (mode.T3 > T2) warnings.push("직각도 T3가 위치도 T2보다 큽니다. 직각도는 위치도보다 작아야 정밀화(refinement)입니다.");
      return { H, F, total, T1, T2, P, D, T3: mode.T3, formula: "T2 = H − F − T1 − 2P·T3/D", warnings };
    }
  }
}
