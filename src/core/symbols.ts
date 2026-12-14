/**
 * 규격별 기하특성·수정기호 정의.
 * - ASME Y14.5-2018: 기하특성 12종(2009판의 동심도·대칭도 삭제)
 * - ISO 1101: 기하특성 14종(동심도/동축도·대칭도 포함)
 * 수정기호 의미는 각 규격 원문 기준. 표기는 유니코드 글자 사용.
 */
export type Standard = "ASME" | "ISO";

export type DatumRule = "none" | "optional" | "required";

export interface Characteristic {
  key: string;
  glyph: string;
  name: string;
  standards: Standard[];
  /** 데이텀 참조 규칙 */
  datum: DatumRule;
  /** 공차값 앞 Ø 사용이 일반적인지(아니면 경고) */
  diameterAllowed: boolean;
}

const BOTH: Standard[] = ["ASME", "ISO"];

export const CHARACTERISTICS: Characteristic[] = [
  { key: "straightness", glyph: "⏤", name: "진직도", standards: BOTH, datum: "none", diameterAllowed: true },
  { key: "flatness", glyph: "⏥", name: "평면도", standards: BOTH, datum: "none", diameterAllowed: false },
  { key: "circularity", glyph: "○", name: "진원도", standards: BOTH, datum: "none", diameterAllowed: false },
  { key: "cylindricity", glyph: "⌭", name: "원통도", standards: BOTH, datum: "none", diameterAllowed: false },
  { key: "profileLine", glyph: "⌒", name: "선의 윤곽도", standards: BOTH, datum: "optional", diameterAllowed: false },
  { key: "profileSurface", glyph: "⌓", name: "면의 윤곽도", standards: BOTH, datum: "optional", diameterAllowed: false },
  { key: "angularity", glyph: "∠", name: "경사도", standards: BOTH, datum: "required", diameterAllowed: true },
  { key: "perpendicularity", glyph: "⟂", name: "직각도", standards: BOTH, datum: "required", diameterAllowed: true },
  { key: "parallelism", glyph: "∥", name: "평행도", standards: BOTH, datum: "required", diameterAllowed: true },
  { key: "position", glyph: "⌖", name: "위치도", standards: BOTH, datum: "optional", diameterAllowed: true },
  { key: "concentricity", glyph: "◎", name: "동심도(동축도)", standards: ["ISO"], datum: "required", diameterAllowed: true },
  { key: "symmetry", glyph: "⌯", name: "대칭도", standards: ["ISO"], datum: "required", diameterAllowed: false },
  { key: "circularRunout", glyph: "↗", name: "원주 흔들림", standards: BOTH, datum: "required", diameterAllowed: false },
  { key: "totalRunout", glyph: "⌰", name: "온 흔들림", standards: BOTH, datum: "required", diameterAllowed: false },
];

export interface Modifier {
  id: string;
  glyph: string;
  name: string;
  standards: Standard[];
  /** 원형 기호(글자 크기 보정 대상)인지 */
  circled: boolean;
}

/** 공차값 뒤에 붙는 수정기호 */
export const TOLERANCE_MODIFIERS: Modifier[] = [
  { id: "M", glyph: "Ⓜ", name: "최대실체(MMC/MMR)", standards: BOTH, circled: true },
  { id: "L", glyph: "Ⓛ", name: "최소실체(LMC/LMR)", standards: BOTH, circled: true },
  { id: "R", glyph: "Ⓡ", name: "상호 요구사항(RPR)", standards: ["ISO"], circled: true },
  { id: "P", glyph: "Ⓟ", name: "돌출 공차역", standards: BOTH, circled: true },
  { id: "F", glyph: "Ⓕ", name: "자유 상태", standards: BOTH, circled: true },
  { id: "T", glyph: "Ⓣ", name: "접평면", standards: ["ASME"], circled: true },
  { id: "U", glyph: "Ⓤ", name: "비대칭 공차역", standards: ["ASME"], circled: true },
  { id: "D", glyph: "△", name: "동적 윤곽(dynamic profile)", standards: ["ASME"], circled: false },
  { id: "ST", glyph: "ST", name: "통계적 공차", standards: ["ASME"], circled: false },
  { id: "CZ", glyph: "CZ", name: "공통 공차역", standards: ["ISO"], circled: false },
  { id: "SZ", glyph: "SZ", name: "개별 공차역", standards: ["ISO"], circled: false },
];

/** 데이텀 참조 뒤에 붙는 수정기호 */
export const DATUM_MODIFIERS: Modifier[] = [
  { id: "M", glyph: "Ⓜ", name: "최대실체 경계(MMB)", standards: BOTH, circled: true },
  { id: "L", glyph: "Ⓛ", name: "최소실체 경계(LMB)", standards: BOTH, circled: true },
  { id: "TR", glyph: "▷", name: "이동(translation)", standards: ["ASME"], circled: false },
];

export function characteristicsFor(std: Standard): Characteristic[] {
  return CHARACTERISTICS.filter((c) => c.standards.includes(std));
}

export function modifiersFor(list: Modifier[], std: Standard): Modifier[] {
  return list.filter((m) => m.standards.includes(std));
}

export function findCharacteristic(key: string): Characteristic | undefined {
  return CHARACTERISTICS.find((c) => c.key === key);
}

/** 슬라이드 글자에서 기하특성 찾기(비슷한 글자도 허용) */
const GLYPH_ALIASES: Record<string, string> = { "⊥": "⟂", "//": "∥", "⌀": "Ø" };

export function characteristicByGlyph(text: string): Characteristic | undefined {
  const t = text.trim();
  const g = GLYPH_ALIASES[t] ?? t;
  return CHARACTERISTICS.find((c) => c.glyph === g);
}

/** 원형 기호 여부(글자 크기 보정용) */
export function isCircledGlyph(ch: string): boolean {
  const cp = ch.codePointAt(0) ?? 0;
  return cp >= 0x24b6 && cp <= 0x24e9;
}
