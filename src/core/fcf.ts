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

export interface FcfData {
  v: number;
  std: Standard;
  characteristic: string;
  diameter: boolean;
  tolerance: string;
  modifiers: string[];
  /** 공차 칸 끝에 붙일 추가 글자(예: 돌출 높이 "10", 비대칭 값 "0.2") */
  extra: string;
  datums: DatumRef[];
}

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
  };
}

/** 글자 조각: scale 은 기본 글자 크기 대비 배율(기호 크기 보정) */
export interface Run {
  text: string;
  scale: number;
}

export interface Cell {
  role: "sym" | "tol" | "d1" | "d2" | "d3";
  runs: Run[];
}

export interface GlyphScale {
  /** 기하특성 기호 배율 */
  symbol: number;
  /** Ⓜ 등 원형 기호 배율 */
  circled: number;
}

export const DEFAULT_SCALE: GlyphScale = { symbol: 1.4, circled: 1.25 };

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

/** 기입틀 칸 목록 생성. 빈 데이텀은 칸을 만들지 않는다. */
export function cellsOf(d: FcfData, scale: GlyphScale = DEFAULT_SCALE): Cell[] {
  const ch = findCharacteristic(d.characteristic);
  const cells: Cell[] = [{ role: "sym", runs: [{ text: ch?.glyph ?? "?", scale: scale.symbol }] }];

  const tol: Run[] = [];
  if (d.diameter) tol.push({ text: "Ø", scale: 1 });
  tol.push({ text: d.tolerance.trim(), scale: 1 });
  tol.push(...modifierRuns(TOLERANCE_MODIFIERS, d.modifiers, scale));
  if (d.extra.trim()) tol.push({ text: " " + d.extra.trim(), scale: 1 });
  cells.push({ role: "tol", runs: mergeRuns(tol) });

  d.datums.slice(0, 3).forEach((dt, i) => {
    if (!dt.ref.trim()) return;
    const runs: Run[] = [{ text: dt.ref.trim(), scale: 1 }, ...modifierRuns(DATUM_MODIFIERS, dt.modifiers, scale)];
    cells.push({ role: (["d1", "d2", "d3"] as const)[i], runs: mergeRuns(runs) });
  });
  return cells;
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

export const cellText = (c: Cell) => c.runs.map((r) => r.text).join("");

/** 한 줄 표기(미리보기·로그용). 예: "⌖|Ø0.1Ⓜ|A|B|C" */
export function toLine(d: FcfData): string {
  return cellsOf(d).map(cellText).join("|");
}

// ───────────── 슬라이드 글자 해석(재편집 시 슬라이드 글자 우선) ─────────────

function consumeModifiers(text: string, list: Modifier[]): { ids: string[]; rest: string } {
  const ids: string[] = [];
  let rest = text;
  // 긴 표기 먼저(예: "ST" 가 "S" 보다 먼저)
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

export interface MergeResult {
  data: FcfData;
  /** 슬라이드 글자를 해석하지 못해 저장값을 쓴 칸 */
  fallbackRoles: string[];
}

/**
 * 저장된 데이터와 슬라이드 글자를 합친다. 규칙: 슬라이드 글자 우선,
 * 해석이 안 되는 칸만 저장값을 쓰고 fallbackRoles 에 기록한다.
 */
export function mergeSlideText(saved: FcfData, texts: Partial<Record<Cell["role"], string>>): MergeResult {
  const data: FcfData = structuredClone(saved);
  const fallbackRoles: string[] = [];

  if (texts.sym !== undefined) {
    const ch = characteristicByGlyph(texts.sym);
    if (ch && ch.standards.includes(saved.std)) data.characteristic = ch.key;
    else fallbackRoles.push("sym");
  }
  if (texts.tol !== undefined) {
    const p = parseTolerance(texts.tol, saved.std);
    if (p) Object.assign(data, p);
    else fallbackRoles.push("tol");
  }
  (["d1", "d2", "d3"] as const).forEach((role, i) => {
    const txt = texts[role];
    if (txt === undefined) {
      // 칸이 없으면(사용자가 지웠거나 원래 없음) 빈 데이텀
      if (data.datums[i]) data.datums[i] = { ref: "", modifiers: [] };
      return;
    }
    const p = parseDatum(txt, saved.std);
    if (p) data.datums[i] = p;
    else if (txt.trim() === "") data.datums[i] = { ref: "", modifiers: [] };
    else fallbackRoles.push(role);
  });
  return { data, fallbackRoles };
}

// ───────────── 입력 검사(경고만, 삽입은 막지 않음) ─────────────

export function validate(d: FcfData): string[] {
  const w: string[] = [];
  const ch = findCharacteristic(d.characteristic);
  if (!ch) return ["기하특성을 선택하세요."];
  if (!ch.standards.includes(d.std)) w.push(`${ch.name}은(는) ${d.std} 규격에 없는 기호입니다.`);

  const v = Number(d.tolerance);
  if (!d.tolerance.trim() || !Number.isFinite(v) || v <= 0) w.push("공차값은 0보다 큰 숫자여야 합니다.");
  if (d.diameter && !ch.diameterAllowed) w.push(`${ch.name}에는 보통 Ø를 붙이지 않습니다.`);

  const refs = d.datums.map((x) => x.ref.trim()).filter(Boolean);
  if (ch.datum === "none" && refs.length) w.push(`${ch.name}은(는) 형상공차라 데이텀을 참조하지 않습니다.`);
  if (ch.datum === "required" && !refs.length) w.push(`${ch.name}에는 데이텀 참조가 필요합니다.`);
  if (new Set(refs).size !== refs.length) w.push("같은 데이텀이 두 번 이상 들어 있습니다.");
  const firstEmpty = d.datums.findIndex((x) => !x.ref.trim());
  if (firstEmpty >= 0 && d.datums.slice(firstEmpty).some((x) => x.ref.trim()))
    w.push("데이텀은 1차부터 빈칸 없이 채우세요.");

  for (const id of d.modifiers) {
    const m = TOLERANCE_MODIFIERS.find((x) => x.id === id);
    if (m && !m.standards.includes(d.std)) w.push(`${m.glyph}(${m.name})는 ${d.std} 규격 기호가 아닙니다.`);
  }
  if (d.modifiers.includes("M") && d.modifiers.includes("L")) w.push("Ⓜ와 Ⓛ는 함께 쓸 수 없습니다.");
  if (d.modifiers.includes("P") && !d.extra.trim()) w.push("Ⓟ(돌출 공차역) 뒤에 돌출 높이를 입력하세요.");
  return w;
}

// ───────────── 저장(태그) 직렬화 ─────────────

export const TAG_KEY = "KJ_FCF";

export function serialize(d: FcfData): string {
  return JSON.stringify(d);
}

export function deserialize(s: string): FcfData | null {
  try {
    const o = JSON.parse(s);
    if (!o || typeof o !== "object" || o.v !== FCF_SCHEMA_VERSION) return null;
    if (typeof o.characteristic !== "string" || !Array.isArray(o.datums)) return null;
    return { ...defaultFcf(o.std === "ISO" ? "ISO" : "ASME"), ...o };
  } catch {
    return null;
  }
}

export { isCircledGlyph };
