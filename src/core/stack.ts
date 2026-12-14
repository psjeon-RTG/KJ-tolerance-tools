/**
 * 1차원 누적공차(스택업). 단위 mm.
 *  Worst Case: ±Σtᵢ,  RSS: ±√(Σtᵢ²),  RSS×1.5: ±1.5·√(Σtᵢ²) (보정 RSS, 사내 관행 계수)
 *  RSS는 각 공차가 독립·정규분포·공정 중심이라는 가정의 통계적 합성.
 */
const r6 = (v: number) => Math.round(v * 1e6) / 1e6;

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

/**
 * 엑셀 양식(수식 포함, R1C1 상대 참조). 선택한 셀을 왼쪽 위로 해서 그대로 쓴다.
 * 열: 번호 | 부품 | 치수(+) | 치수(−) | 공차(±) | 공차² | 설명
 */
export function stackTemplate(n: number, digits = 3): (string | number)[][] {
  if (!(n >= 1 && n <= 200)) throw new Error("행 수는 1~200으로 입력하세요.");
  const R = (v: string) => `=ROUND(${v},${digits})`;
  const out: (string | number)[][] = [["번호", "부품", "치수(+)", "치수(−)", "공차(±)", "공차²", "설명"]];
  for (let i = 1; i <= n; i++) out.push([i, "", "", "", "", `=IF(RC[-1]="","",RC[-1]^2)`, ""]);
  // 합계 행: 데이터 행 n개 위
  out.push(["합계", "", `=SUM(R[-${n}]C:R[-1]C)`, `=SUM(R[-${n}]C:R[-1]C)`, `=SUM(R[-${n}]C:R[-1]C)`, `=SUM(R[-${n}]C:R[-1]C)`, ""]);
  out.push(["", "", "", "", "", "", ""]);
  out.push(["방법", "기준 치수", "± 공차", "최대", "최소", "전체 폭", "비고"]);
  // 합계 행까지 거리: WC 행은 합계 +3, RSS +4, RSS×1.5 +5
  const sumRef = (rowsBelow: number, col: number) => `R[-${rowsBelow}]C[${col}]`; // col: 상대 열
  const nomF = (k: number) => R(`${sumRef(k, 1)}-${sumRef(k, 2)}`); // B열 기준 C합계-D합계
  out.push(["Worst Case", nomF(3), R(`R[-3]C[2]`), R("RC[-2]+RC[-1]"), R("RC[-3]-RC[-2]"), R("2*RC[-3]"), "±Σt"]);
  out.push(["RSS", nomF(4), R(`SQRT(R[-4]C[3])`), R("RC[-2]+RC[-1]"), R("RC[-3]-RC[-2]"), R("2*RC[-3]"), "±√Σt²"]);
  out.push(["RSS × 1.5", nomF(5), R(`1.5*SQRT(R[-5]C[3])`), R("RC[-2]+RC[-1]"), R("RC[-3]-RC[-2]"), R("2*RC[-3]"), "±1.5√Σt²"]);
  return out;
}
