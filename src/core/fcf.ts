/**
 * 기하공차 기입틀(FCF) 데이터 모델·표기·해석·검사.
 * PowerPoint 와 무관한 순수 함수만 둔다(단위 테스트 대상).
 */
import {
  DATUM_MODIFIERS,
  TOLERANCE_MODIFIERS,
  characteristicByGlyph,
  findCharacteristic,
  isCircledGlyph,
  type Modifier,
  type Standard,
} from "./symbols";

export const FCF_SCHEMA_VERSION = 1;

export interface DatumRef {
  /** 데이텀 문자. 예: "A", "A-B" */
  ref: string;
  modifiers: string[];
}

/** 기입틀 한 줄(공차 칸 + 데이텀 칸) */
export interface FcfRow {
  characteristic: string;
  diameter: boolean;
  tolerance: string;
  modifiers: string[];
  /** 공차 칸 끝에 붙일 추가 글자(예: 돌출 높이 "10") */
  extra: string;
  datums: DatumRef[];
}

/**
 * single: 1행
 * composite: 복합 기입틀(기호 칸 하나가 2행을 차지, ASME 복합 위치도 등)
 * twoSingle: 단일 기입틀 2개를 위아래로 붙임(각 행 기호 별도)
 */
export type FcfStructure = "single" | "composite" | "twoSingle";

export type SizeTolType = "none" | "sym" | "dev";

/** 기입틀 위 크기 치수. 예: Ø10±0.1, Ø10 +0.1/-0.05 */
export interface SizeDim {
  enabled: boolean;
  /** "", "Ø", "R", "SØ", "SR", "CR" */
  prefix: string;
  nominal: string;
  tolType: SizeTolType;
  /** 대칭 공차값(±) */
  tol: string;
  upper: string;
  lower: string;
}

export interface Notes {
  /** 앞 주석. 예: 2X */
  front: string;
  /** 뒤 주석. 예: THRU */
  back: string;
  /** 기입틀 오른쪽 */
  right: string;
  /** 기입틀 아래. 예: SEP REQT */
  bottom: string;
}

/** 기입틀 최대 행 수(DCS PowerTools와 같은 8행) */
export const MAX_FCF_ROWS = 8;

export interface FcfData extends FcfRow {
  v: number;
  std: Standard;
  structure: FcfStructure;
  row2: FcfRow;
  /** 3행 이후(복합·다중 구조에서만 사용). 최대 MAX_FCF_ROWS − 2개 */
  more: FcfRow[];
  size: SizeDim;
  notes: Notes;
}

export const SIZE_PREFIXES = ["", "Ø", "R", "SØ", "SR", "CR"];

const emptyDatums = (): DatumRef[] => [0, 1, 2].map(() => ({ ref: "", modifiers: [] }));

export function defaultFcf(std: Standard = "ASME"): FcfData {
  return {
    v: FCF_SCHEMA_VERSION,
    std,
    characteristic: "position",
    diameter: true,
    tolerance: "0.1",
    modifiers: ["M"],
    extra: "",
    datums: [
      { ref: "A", modifiers: [] },
      { ref: "B", modifiers: [] },
      { ref: "C", modifiers: [] },
    ],
    structure: "single",
    row2: {
      characteristic: "position",
      diameter: true,
      tolerance: "0.05",
      modifiers: ["M"],
      extra: "",
      datums: [{ ref: "A", modifiers: [] }, { ref: "", modifiers: [] }, { ref: "", modifiers: [] }],
    },
    more: [],
    size: { enabled: false, prefix: "Ø", nominal: "10", tolType: "sym", tol: "0.1", upper: "0.1", lower: "0" },
    notes: { front: "", back: "", right: "", bottom: "" },
  };
}

/** 글자 조각: scale 은 기본 글자 크기 대비 배율(기호 크기 보정) */
export interface Run {
  text: string;
  scale: number;
}

export type CellRole =
  | "sym" | "tol" | "d1" | "d2" | "d3"
  | "sym2" | "tol2" | "e1" | "e2" | "e3"
  | `sym${number}` | `tol${number}` | `r${number}d${number}`
  | "top" | "right" | "bottom";

export interface Cell {
  role: CellRole;
  runs: Run[];
}

export interface GlyphScale {
  /** 기하특성 기호 배율 */
  symbol: number;
  /** Ⓜ 등 원형 기호 배율 */
  circled: number;
}

export const DEFAULT_SCALE: GlyphScale = { symbol: 1.4, circled: 1.35 };

const byId = (list: Modifier[], id: string) => list.find((m) => m.id === id);

function modifierRuns(list: Modifier[], ids: string[], scale: GlyphScale): Run[] {
  const runs: Run[] = [];
  for (const id of ids) {
    const m = byId(list, id);
    if (!m) continue;
    if (m.circled) runs.push({ text: m.glyph, scale: scale.circled });
    else runs.push({ text: " " + m.glyph, scale: 1 });
  }
  return runs;
}

function mergeRuns(runs: Run[]): Run[] {
  const out: Run[] = [];
  for (const r of runs) {
    if (!r.text) continue;
    const last = out[out.length - 1];
    if (last && last.scale === r.scale) last.text += r.text;
    else out.push({ ...r });
  }
  return out;
}

/** n행(1부터)의 칸 이름. 1·2행은 예전 이름을 유지(저장된 슬라이드 호환). */
export function rowRoles(n: number): { sym: CellRole; tol: CellRole; d: CellRole[] } {
  if (n === 1) return { sym: "sym", tol: "tol", d: ["d1", "d2", "d3"] };
  if (n === 2) return { sym: "sym2", tol: "tol2", d: ["e1", "e2", "e3"] };
  return { sym: `sym${n}`, tol: `tol${n}`, d: [1, 2, 3].map((i) => `r${n}d${i}` as CellRole) };
}

/** 칸 이름 → 행 번호(기입틀 밖 글자는 0) */
export function roleRow(role: CellRole): number {
  if (role === "top" || role === "right" || role === "bottom") return 0;
  if (["sym", "tol", "d1", "d2", "d3"].includes(role)) return 1;
  if (["sym2", "tol2", "e1", "e2", "e3"].includes(role)) return 2;
  const m = /^(?:sym|tol|r)(\d+)/.exec(role);
  return m ? Number(m[1]) : 0;
}

export const isSymRole = (role: CellRole) => role === "sym" || /^sym\d+$/.test(role);
export const isTolRole = (role: CellRole) => role === "tol" || /^tol\d+$/.test(role);

/** 기입틀 행 목록(1행 포함). single 이면 1행만. */
export function frameRows(d: FcfData): FcfRow[] {
  if (d.structure === "single") return [d];
  return [d, d.row2, ...(d.more ?? [])].slice(0, MAX_FCF_ROWS);
}

/** 새 아래 행 기본값: 바로 위 행을 복사하고 공차를 절반으로(복합 기입틀 관행) */
export function newLowerRow(above: FcfRow): FcfRow {
  const t = Number(above.tolerance);
  return {
    ...structuredClone(above),
    tolerance: Number.isFinite(t) && t > 0 ? String(Math.round((t / 2) * 1e4) / 1e4) : above.tolerance,
    datums: structuredClone(above.datums),
  };
}

/** 한 행의 칸 목록. withSym=false 면 기호 칸 생략(복합 기입틀 아래 행). */
export function rowCells(row: FcfRow, n: number, scale: GlyphScale, withSym = true): Cell[] {
  const roles = rowRoles(n);
  const cells: Cell[] = [];
  if (withSym) {
    const ch = findCharacteristic(row.characteristic);
    cells.push({ role: roles.sym, runs: [{ text: ch?.glyph ?? "?", scale: scale.symbol }] });
  }
  const tol: Run[] = [];
  if (row.diameter) tol.push({ text: "Ø", scale: 1 });
  tol.push({ text: row.tolerance.trim(), scale: 1 });
  tol.push(...modifierRuns(TOLERANCE_MODIFIERS, row.modifiers, scale));
  if (row.extra.trim()) tol.push({ text: " " + row.extra.trim(), scale: 1 });
  cells.push({ role: roles.tol, runs: mergeRuns(tol) });
  row.datums.slice(0, 3).forEach((dt, i) => {
    if (!dt.ref.trim()) return;
    const runs: Run[] = [{ text: dt.ref.trim(), scale: 1 }, ...modifierRuns(DATUM_MODIFIERS, dt.modifiers, scale)];
    cells.push({ role: roles.d[i], runs: mergeRuns(runs) });
  });
  return cells;
}

/** 1행 칸 목록(하위 호환) */
export function cellsOf(d: FcfRow, scale: GlyphScale = DEFAULT_SCALE): Cell[] {
  return rowCells(d, 1, scale, true);
}

export const cellText = (c: Cell) => c.runs.map((r) => r.text).join("");

/** 크기 치수 글자. 예: "Ø10±0.1", "Ø10 +0.1/-0.05" */
export function sizeText(s: SizeDim): string {
  if (!s.enabled || !s.nominal.trim()) return "";
  const base = s.prefix + s.nominal.trim();
  if (s.tolType === "sym" && s.tol.trim()) return `${base}±${s.tol.trim()}`;
  if (s.tolType === "dev") return `${base} ${signed(s.upper, "+")}/${signed(s.lower, "-")}`;
  return base;
}

function signed(v: string, defaultSign: "+" | "-"): string {
  const t = v.trim() || "0";
  if (/^[+-]/.test(t)) return t;
  if (Number(t) === 0) return "0";
  return defaultSign + t;
}

/** 기입틀 위 한 줄: 앞 주석 + 크기 치수 + 뒤 주석 */
export function topText(d: FcfData): string {
  return [d.notes.front.trim(), sizeText(d.size), d.notes.back.trim()].filter(Boolean).join(" ");
}

/** 기입틀 전체의 칸·글자 상자 목록 */
export function allCells(d: FcfData, scale: GlyphScale = DEFAULT_SCALE): Cell[] {
  const cells: Cell[] = [];
  const top = topText(d);
  if (top) cells.push({ role: "top", runs: [{ text: top, scale: 1 }] });
  cells.push(...rowCells(d, 1, scale, true));
  frameRows(d).slice(1).forEach((r, i) => cells.push(...rowCells(r, i + 2, scale, d.structure === "twoSingle")));
  if (d.notes.right.trim()) cells.push({ role: "right", runs: [{ text: d.notes.right.trim(), scale: 1 }] });
  if (d.notes.bottom.trim()) cells.push({ role: "bottom", runs: [{ text: d.notes.bottom.trim(), scale: 1 }] });
  return cells;
}

/** 한 줄 표기(미리보기·로그용). 예: "⌖|Ø0.1Ⓜ|A|B|C" */
export function toLine(d: FcfRow): string {
  return cellsOf(d).map(cellText).join("|");
}

// ───────────── 슬라이드 글자 해석(재편집 시 슬라이드 글자 우선) ─────────────

function consumeModifiers(text: string, list: Modifier[]): { ids: string[]; rest: string } {
  const ids: string[] = [];
  let rest = text;
  const sorted = [...list].sort((a, b) => b.glyph.length - a.glyph.length);
  for (;;) {
    rest = rest.replace(/^\s+/, "");
    const m = sorted.find((x) => rest.startsWith(x.glyph));
    if (!m) break;
    ids.push(m.id);
    rest = rest.slice(m.glyph.length);
  }
  return { ids, rest: rest.trim() };
}

export interface ParsedTol {
  diameter: boolean;
  tolerance: string;
  modifiers: string[];
  extra: string;
}

/** 공차 칸 글자 해석. 숫자를 찾지 못하면 null. */
export function parseTolerance(text: string, std: Standard): ParsedTol | null {
  let t = text.trim();
  let diameter = false;
  if (/^[Ø⌀ø]/.test(t)) {
    diameter = true;
    t = t.slice(1).trim();
  }
  const num = /^\d+(?:[.,]\d+)?|^[.,]\d+/.exec(t);
  if (!num) return null;
  const tolerance = num[0].replace(",", ".");
  t = t.slice(num[0].length);
  const allowed = TOLERANCE_MODIFIERS.filter((m) => m.standards.includes(std));
  const { ids, rest } = consumeModifiers(t, allowed);
  return { diameter, tolerance, modifiers: ids, extra: rest };
}

/** 데이텀 칸 글자 해석. 예: "A-B Ⓜ" → { ref: "A-B", modifiers: ["M"] } */
export function parseDatum(text: string, std: Standard): DatumRef | null {
  const t = text.trim();
  const m = /^([A-Z](?:[A-Z]?)(?:\s*-\s*[A-Z]{1,2})*)/.exec(t);
  if (!m) return null;
  const allowed = DATUM_MODIFIERS.filter((x) => x.standards.includes(std));
  const { ids, rest } = consumeModifiers(t.slice(m[0].length), allowed);
  if (rest) return null;
  return { ref: m[1].replace(/\s+/g, ""), modifiers: ids };
}

const NUM = String.raw`\d+(?:[.,]\d+)?`;

/** 기입틀 위 한 줄 해석 → 앞 주석·크기 치수·뒤 주석 */
export function parseTopLine(text: string, saved: SizeDim): { front: string; back: string; size: SizeDim } {
  let t = text.trim();
  const fm = /^(\d+\s*[X×x])(?:\s+|$)/.exec(t);
  const front = fm ? fm[1].replace(/\s+/g, "").replace(/[×x]/, "X") : "";
  if (fm) t = t.slice(fm[0].length);

  const re = new RegExp(
    String.raw`^(SØ|SR|CR|Ø|⌀|R)?\s*(${NUM})(?:\s*±\s*(${NUM})|(?:\s*([+-])\s*|\s+)(${NUM})\s*/\s*([+-]?\s*${NUM}))?(?:\s+|$)`,
  );
  const sm = re.exec(t);
  if (!sm) return { front, back: t, size: { ...saved, enabled: false } };
  const n = (s: string) => s.replace(",", ".").replace(/\s+/g, "");
  const size: SizeDim = { ...saved, enabled: true, prefix: (sm[1] ?? "").replace("⌀", "Ø"), nominal: n(sm[2]) };
  if (sm[3]) Object.assign(size, { tolType: "sym", tol: n(sm[3]) });
  else if (sm[5]) Object.assign(size, { tolType: "dev", upper: (sm[4] === "-" ? "-" : "") + n(sm[5]), lower: n(sm[6]).replace(/^-/, "") });
  else size.tolType = "none";
  return { front, back: t.slice(sm[0].length).trim(), size };
}

export interface MergeResult {
  data: FcfData;
  /** 슬라이드 글자를 해석하지 못해 저장값을 쓴 칸 */
  fallbackRoles: string[];
}

function mergeRow(row: FcfRow, std: Standard, texts: Partial<Record<CellRole, string>>, n: number, fallback: string[], hasSym: boolean) {
  const roles = rowRoles(n);
  if (hasSym && texts[roles.sym] !== undefined) {
    const ch = characteristicByGlyph(texts[roles.sym]!);
    if (ch && ch.standards.includes(std)) row.characteristic = ch.key;
    else fallback.push(roles.sym);
  }
  const tt = texts[roles.tol];
  if (tt !== undefined) {
    const p = parseTolerance(tt, std);
    if (p) Object.assign(row, p);
    else fallback.push(roles.tol);
  }
  roles.d.forEach((role, i) => {
    const txt = texts[role];
    if (txt === undefined || txt.trim() === "") {
      row.datums[i] = { ref: "", modifiers: [] };
      return;
    }
    const p = parseDatum(txt, std);
    if (p) row.datums[i] = p;
    else fallback.push(role);
  });
}

/**
 * 저장된 데이터와 슬라이드 글자를 합친다. 규칙: 슬라이드 글자 우선,
 * 해석이 안 되는 칸만 저장값을 쓰고 fallbackRoles 에 기록한다.
 */
export function mergeSlideText(saved: FcfData, texts: Partial<Record<CellRole, string>>): MergeResult {
  const data: FcfData = structuredClone(saved);
  const fallbackRoles: string[] = [];
  while (data.datums.length < 3) data.datums.push({ ref: "", modifiers: [] });
  data.more = data.more ?? [];
  const rows = frameRows(data);
  for (const r of rows) while (r.datums.length < 3) r.datums.push({ ref: "", modifiers: [] });

  mergeRow(data, saved.std, texts, 1, fallbackRoles, true);
  rows.slice(1).forEach((r, i) => {
    mergeRow(r, saved.std, texts, i + 2, fallbackRoles, saved.structure === "twoSingle");
    if (saved.structure === "composite") r.characteristic = data.characteristic;
  });

  if (texts.top !== undefined) {
    const p = parseTopLine(texts.top, saved.size);
    data.notes.front = p.front;
    data.notes.back = p.back;
    data.size = p.size;
  } else {
    data.notes.front = "";
    data.notes.back = "";
    data.size = { ...data.size, enabled: false };
  }
  data.notes.right = (texts.right ?? "").trim();
  data.notes.bottom = (texts.bottom ?? "").trim();
  return { data, fallbackRoles };
}

// ───────────── 입력 검사(경고만, 삽입은 막지 않음) ─────────────

function validateRow(row: FcfRow, std: Standard, label: string, checkChar: boolean): string[] {
  const w: string[] = [];
  const ch = findCharacteristic(row.characteristic);
  if (!ch) return [`${label}기하특성을 선택하세요.`];
  if (checkChar && !ch.standards.includes(std)) w.push(`${label}${ch.name}은(는) ${std} 규격에 없는 기호입니다.`);

  const v = Number(row.tolerance);
  if (!row.tolerance.trim() || !Number.isFinite(v) || v <= 0) w.push(`${label}공차값은 0보다 큰 숫자여야 합니다.`);
  if (row.diameter && !ch.diameterAllowed) w.push(`${label}${ch.name}에는 보통 Ø를 붙이지 않습니다.`);

  const refs = row.datums.map((x) => x.ref.trim()).filter(Boolean);
  if (ch.datum === "none" && refs.length) w.push(`${label}${ch.name}은(는) 형상공차라 데이텀을 참조하지 않습니다.`);
  if (ch.datum === "required" && !refs.length) w.push(`${label}${ch.name}에는 데이텀 참조가 필요합니다.`);
  if (new Set(refs).size !== refs.length) w.push(`${label}같은 데이텀이 두 번 이상 들어 있습니다.`);
  const firstEmpty = row.datums.findIndex((x) => !x.ref.trim());
  if (firstEmpty >= 0 && row.datums.slice(firstEmpty).some((x) => x.ref.trim()))
    w.push(`${label}데이텀은 1차부터 빈칸 없이 채우세요.`);

  for (const id of row.modifiers) {
    const m = TOLERANCE_MODIFIERS.find((x) => x.id === id);
    if (m && !m.standards.includes(std)) w.push(`${label}${m.glyph}(${m.name})는 ${std} 규격 기호가 아닙니다.`);
  }
  if (row.modifiers.includes("M") && row.modifiers.includes("L")) w.push(`${label}Ⓜ와 Ⓛ는 함께 쓸 수 없습니다.`);
  if (row.modifiers.includes("D") && !["profileSurface", "profileLine"].includes(ch.key))
    w.push(`${label}△(동적 윤곽)은 윤곽도에만 씁니다(ASME Y14.5-2018).`);
  if (row.modifiers.includes("P") && !row.extra.trim()) w.push(`${label}Ⓟ(돌출 공차역) 뒤에 돌출 높이를 입력하세요.`);
  return w;
}

export function validate(d: FcfData): string[] {
  const rows = frameRows(d);
  const multi = rows.length > 1;
  const w = validateRow(d, d.std, multi ? "1행: " : "", true);
  rows.slice(1).forEach((r, i) => {
    const row = d.structure === "composite" ? { ...r, characteristic: d.characteristic } : r;
    w.push(...validateRow(row, d.std, `${i + 2}행: `, d.structure === "twoSingle"));
  });
  if ((d.more?.length ?? 0) > MAX_FCF_ROWS - 2) w.push(`FCF는 최대 ${MAX_FCF_ROWS}행까지 넣을 수 있습니다.`);
  if (d.structure === "composite") {
    const ch = findCharacteristic(d.characteristic);
    if (ch && !["position", "profileSurface", "profileLine"].includes(ch.key))
      w.push("복합 FCF는 위치도·윤곽도에 씁니다.");
    // ASME Y14.5-2018 10.5.1: 아래 행 데이텀은 윗행 데이텀을 같은 순서로 반복(일부 생략 가능),
    // 아래 행으로 갈수록 공차가 작아진다.
    const up = d.datums.map((x) => x.ref.trim()).filter(Boolean);
    rows.slice(1).forEach((r, i) => {
      const low = r.datums.map((x) => x.ref.trim()).filter(Boolean);
      if (low.some((x, j) => up[j] !== x)) w.push(`${i + 2}행 데이텀은 1행 데이텀을 같은 순서로 반복해야 합니다(일부 생략 가능).`);
      const tUp = Number(rows[i].tolerance);
      const tLow = Number(r.tolerance);
      if (Number.isFinite(tUp) && Number.isFinite(tLow) && tLow >= tUp) w.push(`복합 FCF ${i + 2}행 공차는 ${i + 1}행보다 작아야 합니다.`);
    });
  }
  if (d.size.enabled) {
    if (!Number.isFinite(Number(d.size.nominal)) || !d.size.nominal.trim()) w.push("크기 치수 기준값을 숫자로 입력하세요.");
    if (d.size.tolType === "sym" && !(Number(d.size.tol) > 0)) w.push("크기 공차(±)는 0보다 커야 합니다.");
    if (d.size.tolType === "dev") {
      const up = Number(signed(d.size.upper, "+"));
      const lo = Number(signed(d.size.lower, "-"));
      if (!(up > lo)) w.push("크기 공차의 위 치수 허용차가 아래 치수 허용차보다 커야 합니다.");
    }
  }
  if (d.notes.front.trim() && !/^\d+\s*[X×]$/i.test(d.notes.front.trim()))
    w.push("앞 주석은 보통 2X 처럼 개수를 씁니다.");
  return w;
}

// ───────────── 저장(태그) 직렬화 ─────────────

export const TAG_KEY = "KJ_FCF";

export function serialize(d: FcfData): string {
  return JSON.stringify(d);
}

/** 저장값 읽기. M1(0.3)에서 저장한 값처럼 새 항목이 없으면 기본값으로 채운다. */
export function deserialize(s: string): FcfData | null {
  try {
    const o = JSON.parse(s);
    if (!o || typeof o !== "object" || o.v !== FCF_SCHEMA_VERSION) return null;
    if (typeof o.characteristic !== "string" || !Array.isArray(o.datums)) return null;
    const base = defaultFcf(o.std === "ISO" ? "ISO" : "ASME");
    return {
      ...base,
      ...o,
      row2: { ...base.row2, ...(o.row2 ?? {}) },
      more: Array.isArray(o.more) ? o.more.slice(0, MAX_FCF_ROWS - 2).map((r: Partial<FcfRow>) => ({ ...base.row2, ...r })) : [],
      size: { ...base.size, ...(o.size ?? {}) },
      notes: { ...base.notes, ...(o.notes ?? {}) },
      structure: o.structure ?? "single",
    };
  } catch {
    return null;
  }
}

export { emptyDatums, isCircledGlyph };
