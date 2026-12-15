/**
 * 1차원 누적공차(스택업). 단위 mm.
 *  Worst Case: ±Σtᵢ,  RSS: ±√(Σtᵢ²),  RSS×1.5: ±1.5·√(Σtᵢ²) (보정 RSS, 사내 관행 계수)
 *  RSS는 각 공차가 독립·정규분포·공정 중심이라는 가정의 통계적 합성.
 */
import { r6 } from "./util";

export interface StackRow {
  name?: string;
  /** +: 간격을 늘리는 방향, −: 줄이는 방향 */
  dir: 1 | -1;
  nominal: number;
  /** ± 공차(양측). 비대칭은 공차 변환 후 입력 */
  tol: number;
}

export interface StackLine {
  method: "Worst Case" | "RSS" | "RSS × 1.5";
  nominal: number;
  tol: number;
  max: number;
  min: number;
  width: number;
}

export function computeStack(rows: StackRow[]): { plus: number; minus: number; sumTol: number; sumSq: number; lines: StackLine[] } {
  if (!rows.length) throw new Error("행을 하나 이상 입력하세요.");
  for (const r of rows) if (!Number.isFinite(r.nominal) || !(r.tol >= 0)) throw new Error("치수와 공차(0 이상)를 숫자로 입력하세요.");
  const plus = rows.filter((r) => r.dir === 1).reduce((s, r) => s + r.nominal, 0);
  const minus = rows.filter((r) => r.dir === -1).reduce((s, r) => s + r.nominal, 0);
  const sumTol = rows.reduce((s, r) => s + r.tol, 0);
  const sumSq = rows.reduce((s, r) => s + r.tol * r.tol, 0);
  const nominal = plus - minus;
  const line = (method: StackLine["method"], t: number): StackLine => ({ method, nominal: r6(nominal), tol: r6(t), max: r6(nominal + t), min: r6(nominal - t), width: r6(2 * t) });
  const rss = Math.sqrt(sumSq);
  return { plus: r6(plus), minus: r6(minus), sumTol: r6(sumTol), sumSq: r6(sumSq), lines: [line("Worst Case", sumTol), line("RSS", rss), line("RSS × 1.5", 1.5 * rss)] };
}
