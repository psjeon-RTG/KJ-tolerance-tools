/**
 * 데이텀 형체 기호·데이텀 타겟 기호 데이터.
 * ASME Y14.5-2018: 데이텀 형체 삼각형은 채움, 데이텀 문자로 I·O·Q 사용 안 함.
 * ISO 5459: 채운/빈 삼각형 모두 허용.
 */
import type { Dir, TargetEnd } from "./annot";
import type { Standard } from "./symbols";

export const DATUM_TAG_KEY = "KJ_DATUM";
export const TARGET_TAG_KEY = "KJ_DTGT";

export interface DatumSymbolData {
  v: number;
  std: Standard;
  letter: string;
  filled: boolean;
  dir: Dir;
  leader: number;
}

export function defaultDatumSymbol(std: Standard = "ASME"): DatumSymbolData {
  return { v: 1, std, letter: "A", filled: true, dir: "D", leader: 14 };
}

export function validateDatumSymbol(d: DatumSymbolData): string[] {
  const w: string[] = [];
  const l = d.letter.trim();
  if (!/^[A-Z]{1,2}$/.test(l)) w.push("데이텀 문자는 영문 대문자 1~2자로 입력하세요.");
  if (d.std === "ASME" && /[IOQ]/.test(l)) w.push("ASME Y14.5는 데이텀 문자로 I, O, Q를 쓰지 않습니다.");
  if (d.std === "ASME" && !d.filled) w.push("ASME Y14.5 데이텀 삼각형은 채워서 표시합니다.");
  if (!(d.leader >= 0 && d.leader <= 300)) w.push("연결선 길이는 0~300pt로 입력하세요.");
  return w;
}

export interface DatumTargetData {
  v: number;
  std: Standard;
  /** 타겟 영역 크기 접두: "Ø", "□", "" */
  sizePrefix: string;
  size: string;
  /** 예: A1 */
  label: string;
  dir: Dir;
  leader: number;
  dashed: boolean;
  end: TargetEnd;
}

export function defaultDatumTarget(std: Standard = "ASME"): DatumTargetData {
  return { v: 1, std, sizePrefix: "Ø", size: "", label: "A1", dir: "DL", leader: 32, dashed: false, end: "none" };
}

export const targetSizeText = (d: DatumTargetData) => (d.size.trim() ? d.sizePrefix + d.size.trim() : "");

export function validateDatumTarget(d: DatumTargetData): string[] {
  const w: string[] = [];
  if (!/^[A-Z]{1,2}\d{1,2}$/.test(d.label.trim())) w.push("타겟 문자는 데이텀 문자 + 번호로 입력하세요(예: A1).");
  if (d.std === "ASME" && /^[A-Z]*[IOQ]/.test(d.label.trim())) w.push("ASME Y14.5는 데이텀 문자로 I, O, Q를 쓰지 않습니다.");
  if (d.size.trim() && !(Number(d.size) > 0)) w.push("타겟 영역 크기는 0보다 큰 숫자로 입력하세요.");
  if (!(d.leader >= 0 && d.leader <= 300)) w.push("연결선 길이는 0~300pt로 입력하세요.");
  return w;
}

function parseJson<T extends { v: number }>(s: string, base: T): T | null {
  try {
    const o = JSON.parse(s);
    if (!o || o.v !== 1) return null;
    return { ...base, ...o };
  } catch {
    return null;
  }
}

export const serializeDatum = (d: DatumSymbolData) => JSON.stringify(d);
export const deserializeDatum = (s: string) => parseJson<DatumSymbolData>(s, defaultDatumSymbol());
export const serializeTarget = (d: DatumTargetData) => JSON.stringify(d);
export const deserializeTarget = (s: string) => parseJson<DatumTargetData>(s, defaultDatumTarget());

export type SymbolGroup = "공통 · ASME / ISO" | "ASME · Y14.5-2018" | "ISO · GPS";

/** 특수기호 목록(커서 위치 삽입용). 근거: ASME Y14.5-2018 기호표, ISO 1101·ISO 5459·ISO 129-1 */
export interface SpecialSymbol {
  glyph: string;
  name: string;
  group: SymbolGroup;
  /** 테두리 도형. hex = 육각형(ASME Y14.5-2018 기호표: ST 통계적 공차, CF 연속 형체) */
  frame?: "hex";
}

/** 육각형 테두리로 그리는 기호 */
export const HEX_SYMBOLS = ["ST", "CF"];

export const SPECIAL_SYMBOLS: SpecialSymbol[] = [
  ...([
    ["±", "플러스마이너스"], ["Ø", "지름"], ["SØ", "구 지름"], ["Ⓜ", "최대실체"], ["Ⓛ", "최소실체"],
    ["Ⓟ", "돌출 공차역"], ["Ⓕ", "자유 상태"], ["Ⓣ", "접평면"], ["R", "반지름"], ["SR", "구 반지름"],
    ["CR", "제어 반지름"], ["°", "각도"], ["□", "정사각형"], ["( )", "참고 치수"], ["⌴", "카운터보어"],
    ["⌵", "카운터싱크"], ["↧", "깊이"], ["↔", "사이(between)"], ["⏤", "진직도"], ["⏥", "평면도"],
    ["○", "진원도"], ["⌭", "원통도"], ["⌒", "선의 윤곽도"], ["⌓", "면의 윤곽도"], ["∥", "평행도"],
    ["⟂", "직각도"], ["∠", "경사도"], ["⌖", "위치도"], ["◎", "동심도"], ["⌯", "대칭도"],
    ["↗", "원주 흔들림"], ["⌰", "온 흔들림"], ["⌲", "원뿔 테이퍼"], ["⌳", "기울기"], ["×", "개수(X)"],
  ] as const).map(([glyph, name]) => ({ glyph, name, group: "공통 · ASME / ISO" as SymbolGroup })),
  ...([
    ["Ⓤ", "비대칭 공차역"], ["ST", "통계적 공차"], ["CF", "연속 형체"], ["Ⓘ", "독립성"],
    ["△", "동적 윤곽(dynamic profile)"], ["▷", "데이텀 이동"],
  ] as const).map(([glyph, name]) => ({
    glyph, name, group: "ASME · Y14.5-2018" as SymbolGroup, ...(HEX_SYMBOLS.includes(glyph) ? { frame: "hex" as const } : {}),
  })),
  ...([
    ["Ⓔ", "포락 조건"], ["Ⓡ", "상호 요구사항"], ["CZ", "공통 공차역"], ["CZR", "회전 공통 공차역"], ["SZ", "개별 공차역"],
    ["SIM", "동시 요구사항"], ["UF", "결합 형체"], ["UZ", "오프셋 공차역"], ["ACS", "임의 단면"],
  ] as const).map(([glyph, name]) => ({ glyph, name, group: "ISO · GPS" as SymbolGroup })),
];
