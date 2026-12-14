/** 엑셀 표 일괄 계산: 선택 영역의 행을 읽어 결과 행을 만든다(Office 없이 테스트 가능). */
import { FIT_NAME, fit, limits, tolerance } from "./iso286";

export type Cell = string | number | boolean | null;

/** 2열(치수, 기호) → 공차역, 3열(치수, 구멍, 축) → 끼워맞춤 */
export const HEADERS = {
  tol: ["위 편차(µm)", "아래 편차(µm)", "최대(mm)", "최소(mm)", "IT(µm)"],
  fit: ["구멍 위(µm)", "구멍 아래(µm)", "축 위(µm)", "축 아래(µm)", "최대 틈새(µm)", "최소 틈새(µm)", "판정"],
};

const num = (c: Cell) => (typeof c === "number" ? c : typeof c === "string" && c.trim() !== "" ? Number(c.replace(/[Øø\s]/g, "")) : NaN);
const str = (c: Cell) => (c === null || c === undefined ? "" : String(c).trim());
const isBlankRow = (r: Cell[]) => r.every((c) => str(c) === "");

export interface BatchResult {
  mode: "tol" | "fit";
  /** 결과 행(입력과 같은 행 수). 머리행이면 머리 글자 */
  rows: Cell[][];
  errors: number;
}

export function computeBatch(values: Cell[][]): BatchResult {
  if (!values.length) throw new Error("선택 영역이 비어 있습니다.");
  const cols = values[0].length;
  if (cols !== 2 && cols !== 3) throw new Error("2열(치수, 공차 기호) 또는 3열(치수, 구멍, 축)을 선택하세요.");
  const mode = cols === 2 ? "tol" : "fit";
  let errors = 0;
  const rows = values.map((r, i): Cell[] => {
    const width = HEADERS[mode].length;
    if (isBlankRow(r)) return Array(width).fill("");
    const size = num(r[0]);
    if (i === 0 && Number.isNaN(size)) return [...HEADERS[mode]];
    try {
      if (mode === "tol") {
        const d = tolerance(size, str(r[1]));
        const lm = limits(d);
        return [d.upper, d.lower, lm.max, lm.min, d.it];
      }
      const f = fit(size, `${str(r[1])}/${str(r[2])}`);
      return [f.hole.upper, f.hole.lower, f.shaft.upper, f.shaft.lower, f.maxClearance, f.minClearance, FIT_NAME[f.type]];
    } catch (e) {
      errors++;
      return ["오류: " + (e instanceof Error ? e.message : String(e)), ...Array(width - 1).fill("")];
    }
  });
  return { mode, rows, errors };
}

/** 단건 결과를 엑셀에 쓸 작은 표 */
export function fitReport(size: number, holeCode: string, shaftCode: string): Cell[][] {
  const f = fit(size, `${holeCode}/${shaftCode}`);
  const lh = limits(f.hole), ls = limits(f.shaft);
  return [
    [`Ø${size} ${f.hole.letter}${f.hole.grade}/${f.shaft.letter}${f.shaft.grade}`, "위 편차(µm)", "아래 편차(µm)", "최대(mm)", "최소(mm)"],
    [`구멍 ${f.hole.letter}${f.hole.grade}`, f.hole.upper, f.hole.lower, lh.max, lh.min],
    [`축 ${f.shaft.letter}${f.shaft.grade}`, f.shaft.upper, f.shaft.lower, ls.max, ls.min],
    ["최대 틈새(µm)", f.maxClearance, "최소 틈새(µm)", f.minClearance, FIT_NAME[f.type]],
  ];
}
