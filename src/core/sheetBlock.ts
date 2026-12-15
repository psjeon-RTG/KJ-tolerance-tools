/**
 * 시트 블록: 엑셀 시트에 그대로 쓰는 계산 블록(입력 셀 + 기본 엑셀 수식).
 * 애드인(Office.js)과 샘플·검증 스크립트(openpyxl + LibreOffice)가 같은 정의를 쓴다.
 * 주소는 A1 형식, 원점(선택한 셀) 기준으로 만든다. 단위 mm.
 */
import { FIT_NAME, fit, tolerance } from "./iso286";
import { r6 } from "./util";

/** title 제목, head 머리글, label 행 이름, input 입력(노랑), lookup 표 조회 값(파랑), calc 수식, key 핵심 결과(초록), judge 판정(조건부 서식), desc 표 안 계산식 설명, note 오류 등 안내 */
export type Kind = "title" | "head" | "label" | "input" | "lookup" | "calc" | "key" | "judge" | "desc" | "note";

export interface BCell {
  /** 값 또는 "=" 로 시작하는 수식 */
  v: string | number;
  k: Kind;
  /** 숫자 서식(엑셀 number format) */
  nf?: string;
}

export interface Block {
  cells: (BCell | null)[][];
  /** [행, 열, 행 수, 열 수] (블록 기준 0부터) */
  merges: [number, number, number, number][];
  /** 행 높이(pt). 줄바꿈 설명 행 */
  rowHeights?: Record<number, number>;
  /** 판정 조건부 서식을 걸 구간 [행, 열, 행 수, 열 수] */
  judges?: [number, number, number, number][];
}

export interface Origin {
  /** 0부터 */
  row: number;
  col: number;
}

/** 서식(애드인·샘플 공통) */
export const STYLE: Record<Kind, { fill?: string; font?: string; bold?: boolean; italic?: boolean; align?: "left" | "center" | "right"; wrap?: boolean }> = {
  title: { fill: "#1F3A5F", font: "#FFFFFF", bold: true, align: "left" },
  head: { fill: "#D9E1F2", bold: true, align: "center" },
  label: { bold: true, align: "left" },
  input: { fill: "#FFF2CC", align: "center" },
  lookup: { fill: "#DDEBF7", align: "center" },
  calc: { align: "center" },
  key: { fill: "#E2EFDA", bold: true, align: "center" },
  judge: { bold: true, align: "center" },
  desc: { font: "#595959", align: "left", wrap: true },
  note: { font: "#595959", italic: true, align: "left" },
};

/** 판정 조건부 서식(엑셀 기본 '좋음·보통·나쁨' 색): 셀 글자가 texts 중 하나와 같으면 적용 */
export const JUDGE_COLORS: { texts: string[]; fill: string; font: string }[] = [
  { texts: [FIT_NAME.clearance, "합격", "여유", "조립 가능"], fill: "#C6EFCE", font: "#006100" },
  { texts: [FIT_NAME.transition, "경계 접촉"], fill: "#FFEB9C", font: "#9C5700" },
  { texts: [FIT_NAME.interference, "불합격", "간섭", "조립 불가"], fill: "#FFC7CE", font: "#9C0006" },
];
/** 조건부 서식 수식(범위 왼쪽 위 셀 기준 상대 참조) */
export const judgeRule = (topLeft: string, texts: string[]) => `OR(${texts.map((t) => `${topLeft}="${t}"`).join(",")})`;

/** 숫자 서식: 블록 안에서 소수 자릿수를 하나로 통일(기본 3자리, 더 잘게 쪼개진 값이 있으면 4자리) */
export const mmFormat = (digits: number) => "0." + "0".repeat(digits);
/** 틈새: 음수(죔새)는 빨간 글씨 */
export const clrFormat = (digits: number) => `${mmFormat(digits)};[Red]-${mmFormat(digits)}`;
const decimals = (v: number) => {
  for (let d = 0; d <= 6; d++) if (Math.abs(Math.round(v * 10 ** d) - v * 10 ** d) < 1e-6) return d;
  return 6;
};
export const digitsFor = (vals: number[]) => Math.min(6, Math.max(3, ...vals.map(decimals)));

export function colName(c: number): string {
  let s = "";
  for (let n = c + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

/** 블록 안 (r, c) 의 A1 주소 */
const at = (o: Origin) => (r: number, c: number, absCol = false) => (absCol ? "$" : "") + colName(o.col + c) + (o.row + r + 1);

const judge = (minRef: string, maxRef: string) =>
  `=IF(ROUND(${minRef},6)>=0,"${FIT_NAME.clearance}",IF(ROUND(${maxRef},6)<=0,"${FIT_NAME.interference}","${FIT_NAME.transition}"))`;

/** 구멍·축 두 행 + 틈새·판정 (수동·끼워맞춤 공통 틀) */
function twoPartBlock(o: Origin, title: string, parts: { label: string; size: number; lower: number; upper: number }[], kind: Kind): Block {
  const a = at(o);
  const W = 6;
  // 편측 틈새(÷2)까지 화면 반올림 없이 보이도록 자릿수를 정한다
  const [h, sh] = parts;
  const half = [(h.size + h.lower - sh.size - sh.upper) / 2, (h.size + h.upper - sh.size - sh.lower) / 2].map(r6);
  const d = digitsFor([...parts.flatMap((p) => [p.size, p.lower, p.upper]), ...half]);
  const MM = mmFormat(d), CLR = clrFormat(d);
  const cells: (BCell | null)[][] = [
    [{ v: title, k: "title" }, null, null, null, null, null],
    ["구분", "기준 치수", "아래 공차(−)", "위 공차(+)", "최소", "최대"].map((v) => ({ v, k: "head" as Kind })),
  ];
  parts.forEach((p, i) => {
    const r = 2 + i;
    cells.push([
      { v: p.label, k: "label" },
      { v: p.size, k: kind, nf: MM },
      { v: p.lower, k: kind, nf: MM },
      { v: p.upper, k: kind, nf: MM },
      { v: `=${a(r, 1)}+${a(r, 2)}`, k: "calc", nf: MM },
      { v: `=${a(r, 1)}+${a(r, 3)}`, k: "calc", nf: MM },
    ]);
  });
  // 행 2 = 구멍, 3 = 축. 최소 틈새 = 구멍 최소 − 축 최대, 최대 틈새 = 구멍 최대 − 축 최소
  cells.push([{ v: "틈새(지름)", k: "label" }, { v: "최소 = 구멍 최소 − 축 최대\n최대 = 구멍 최대 − 축 최소 (−는 죔새)", k: "desc" }, null, null, { v: `=${a(2, 4)}-${a(3, 5)}`, k: "key", nf: CLR }, { v: `=${a(2, 5)}-${a(3, 4)}`, k: "key", nf: CLR }]);
  cells.push([{ v: "틈새(편측)", k: "label" }, { v: "지름 틈새 ÷ 2 (한쪽 틈새)", k: "desc" }, null, null, { v: `=${a(4, 4)}/2`, k: "calc", nf: CLR }, { v: `=${a(4, 5)}/2`, k: "calc", nf: CLR }]);
  cells.push([{ v: "판정", k: "label" }, { v: judge(a(4, 4), a(4, 5)), k: "judge" }, null, null, null, null]);
  return { cells, merges: [[0, 0, 1, W], [4, 1, 1, 3], [5, 1, 1, 3], [6, 1, 1, W - 1]], judges: [[6, 1, 1, W - 1]], rowHeights: { 4: 28 } };
}

export interface ManualInput {
  hole: { size: number; lower: number; upper: number };
  shaft: { size: number; lower: number; upper: number };
}

export const MANUAL_DEFAULT: ManualInput = { hole: { size: 25, lower: 0, upper: 0.021 }, shaft: { size: 25, lower: -0.02, upper: -0.007 } };

/** 수동 끼워맞춤 블록: 노란 칸(치수·공차)만 바꾸면 나머지는 수식으로 다시 계산 */
export function manualBlock(o: Origin, inp: ManualInput = MANUAL_DEFAULT): Block {
  return twoPartBlock(
    o,
    "수동 끼워맞춤 (단위 mm)",
    [{ label: "구멍", ...inp.hole }, { label: "축", ...inp.shaft }],
    "input",
  );
}

const mm = (um: number) => r6(um / 1000); // µm → mm

/** ISO 286 끼워맞춤 블록: 편차는 표 조회 값(파랑), 최소·최대·틈새·판정은 수식 */
export function fitBlock(o: Origin, size: number, holeCode: string, shaftCode: string): Block {
  const f = fit(size, `${holeCode}/${shaftCode}`);
  const h = f.hole, s = f.shaft;
  const hc = `${h.letter}${h.grade}`, sc = `${s.letter}${s.grade}`;
  return twoPartBlock(
    o,
    `끼워맞춤 Ø${size} ${hc}/${sc} (단위 mm · 구멍 IT${h.grade} ${h.it} µm, 축 IT${s.grade} ${s.it} µm · KS B ISO 286-1)`,
    [
      { label: `구멍 ${hc}`, size, lower: mm(h.lower), upper: mm(h.upper) },
      { label: `축 ${sc}`, size, lower: mm(s.lower), upper: mm(s.upper) },
    ],
    "lookup",
  );
}

export type Cell = string | number | boolean | null;

export const BATCH_HEADERS = {
  tol: ["아래 편차", "위 편차", "최소", "최대", "IT(µm)"],
  fit: ["구멍 아래", "구멍 위", "축 아래", "축 위", "구멍 최소", "구멍 최대", "축 최소", "축 최대", "최소 틈새", "최대 틈새", "판정"],
};

const num = (c: Cell) => (typeof c === "number" ? c : typeof c === "string" && c.trim() !== "" ? Number(c.replace(/[Øø\s]/g, "")) : NaN);
const str = (c: Cell) => (c === null || c === undefined ? "" : String(c).trim());

/**
 * 일괄 계산: 선택 영역(2열 치수|기호, 3열 치수|구멍|축) 오른쪽에 붙일 블록.
 * o 는 선택 영역의 왼쪽 위. 편차는 값, 최소·최대·틈새·판정은 같은 행의 치수 셀을 참조하는 수식.
 */
export function batchBlock(o: Origin, values: Cell[][]): { block: Block; errors: number; mode: "tol" | "fit" } {
  if (!values.length) throw new Error("선택 영역이 비어 있습니다.");
  const cols = values[0].length;
  if (cols !== 2 && cols !== 3) throw new Error("2열(치수, 공차 기호) 또는 3열(치수, 구멍, 축)을 선택하세요.");
  const mode = cols === 2 ? "tol" : "fit";
  const a = at(o);
  const W = BATCH_HEADERS[mode].length;
  const x = (j: number) => cols + j; // 결과 j번째 열의 블록 내 열 번호
  let errors = 0;
  const cells = values.map((r, i): (BCell | null)[] => {
    const out: (BCell | null)[] = Array(cols).fill(null);
    const empty = (): (BCell | null)[] => [...out, ...Array(W).fill(null)];
    if (r.every((c) => str(c) === "")) return empty();
    const size = num(r[0]);
    if (i === 0 && Number.isNaN(size)) return [...out, ...BATCH_HEADERS[mode].map((v) => ({ v, k: "head" as Kind }))];
    // 치수 셀이 글자(예: "Ø25")면 수식이 #VALUE! 가 되므로 그 행은 읽은 숫자를 수식에 직접 넣는다
    const S = typeof r[0] === "number" ? a(i, 0) : String(size);
    try {
      if (mode === "tol") {
        const d = tolerance(size, str(r[1]));
        return [
          ...out,
          { v: mm(d.lower), k: "lookup", nf: "@MM" },
          { v: mm(d.upper), k: "lookup", nf: "@MM" },
          { v: `=${S}+${a(i, x(0))}`, k: "calc", nf: "@MM" },
          { v: `=${S}+${a(i, x(1))}`, k: "calc", nf: "@MM" },
          { v: d.it, k: "lookup", nf: "0.##" },
        ];
      }
      const f = fit(size, `${str(r[1])}/${str(r[2])}`);
      const c = (j: number) => a(i, x(j));
      return [
        ...out,
        { v: mm(f.hole.lower), k: "lookup", nf: "@MM" },
        { v: mm(f.hole.upper), k: "lookup", nf: "@MM" },
        { v: mm(f.shaft.lower), k: "lookup", nf: "@MM" },
        { v: mm(f.shaft.upper), k: "lookup", nf: "@MM" },
        { v: `=${S}+${c(0)}`, k: "calc", nf: "@MM" },
        { v: `=${S}+${c(1)}`, k: "calc", nf: "@MM" },
        { v: `=${S}+${c(2)}`, k: "calc", nf: "@MM" },
        { v: `=${S}+${c(3)}`, k: "calc", nf: "@MM" },
        { v: `=${c(4)}-${c(7)}`, k: "key", nf: "@CLR" },
        { v: `=${c(5)}-${c(6)}`, k: "key", nf: "@CLR" },
        { v: judge(c(8), c(9)), k: "judge" },
      ];
    } catch (e) {
      errors++;
      return [...out, { v: "오류: " + (e instanceof Error ? e.message : String(e)), k: "note" }, ...Array(W - 1).fill(null)];
    }
  });
  // 소수 자릿수 통일: 블록 전체의 조회 값·치수 기준
  const nums = cells.flatMap((r) => r.filter((c): c is BCell => !!c && c.k === "lookup" && typeof c.v === "number" && c.nf === "@MM").map((c) => c.v as number));
  const sizes = values.map((r) => num(r[0])).filter((v) => Number.isFinite(v));
  const d = digitsFor([...nums, ...sizes]);
  for (const r of cells) for (const c of r) if (c?.nf === "@MM") c.nf = mmFormat(d); else if (c?.nf === "@CLR") c.nf = clrFormat(d);
  const judges: [number, number, number, number][] = mode === "fit" ? [[0, x(10), values.length, 1]] : [];
  return { block: { cells, merges: [], judges }, errors, mode };
}

/** 일괄 계산 입력 양식(머리행 + 보기 2행) */
export function batchTemplate(): Block {
  const head = ["치수(mm)", "구멍", "축"].map((v) => ({ v, k: "head" as Kind }));
  const row = (s: number, h: string, sh: string): BCell[] => [
    { v: s, k: "input", nf: "0.###" },
    { v: h, k: "input" },
    { v: sh, k: "input" },
  ];
  return { cells: [head, row(25, "H7", "g6"), row(40, "H7", "p6")], merges: [] };
}

/** 셀 서식을 열마다 같은 종류가 이어지는 세로 구간으로 묶는다(엑셀 서식 호출 수 줄이기) */
export function styleRuns(b: Block): { kind: Kind; nf?: string; row: number; col: number; rows: number }[] {
  const runs: { kind: Kind; nf?: string; row: number; col: number; rows: number }[] = [];
  const width = Math.max(...b.cells.map((r) => r.length));
  for (let c = 0; c < width; c++) {
    let cur: (typeof runs)[number] | null = null;
    for (let r = 0; r < b.cells.length; r++) {
      const cell = b.cells[r][c];
      if (cell && cur && cur.kind === cell.k && cur.nf === cell.nf && cur.row + cur.rows === r) cur.rows++;
      else if (cell) runs.push((cur = { kind: cell.k, nf: cell.nf, row: r, col: c, rows: 1 }));
      else cur = null;
    }
  }
  return runs;
}
