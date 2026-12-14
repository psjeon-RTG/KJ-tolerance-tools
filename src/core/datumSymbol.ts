/** 데이텀 피처 기호 데이터. ASME Y14.5: 채운 삼각형, I·O·Q 사용 안 함. ISO 5459: 채운/빈 삼각형. */
import type { Standard } from "./symbols";

export const DATUM_TAG_KEY = "KJ_DATUM";

export interface DatumSymbolData {
  v: number;
  std: Standard;
  letter: string;
  filled: boolean;
}

export function defaultDatumSymbol(std: Standard = "ASME"): DatumSymbolData {
  return { v: 1, std, letter: "A", filled: true };
}

export function validateDatumSymbol(d: DatumSymbolData): string[] {
  const w: string[] = [];
  const l = d.letter.trim();
  if (!/^[A-Z]{1,2}$/.test(l)) w.push("데이텀 문자는 영문 대문자 1~2자로 입력하세요.");
  if (d.std === "ASME" && /[IOQ]/.test(l)) w.push("ASME Y14.5는 데이텀 문자로 I, O, Q를 쓰지 않습니다.");
  if (d.std === "ASME" && !d.filled) w.push("ASME Y14.5 데이텀 삼각형은 채워서 표시합니다.");
  return w;
}

export function serializeDatum(d: DatumSymbolData): string {
  return JSON.stringify(d);
}

export function deserializeDatum(s: string): DatumSymbolData | null {
  try {
    const o = JSON.parse(s);
    if (!o || o.v !== 1 || typeof o.letter !== "string") return null;
    return { ...defaultDatumSymbol(o.std === "ISO" ? "ISO" : "ASME"), ...o };
  } catch {
    return null;
  }
}

/** 특수기호 목록(커서 위치 삽입용). 근거: ASME Y14.5-2018 기호표, ISO 129-1 등 */
export const SPECIAL_SYMBOLS: { glyph: string; name: string }[] = [
  { glyph: "Ø", name: "지름" },
  { glyph: "R", name: "반지름" },
  { glyph: "SØ", name: "구 지름" },
  { glyph: "SR", name: "구 반지름" },
  { glyph: "CR", name: "제어 반지름" },
  { glyph: "□", name: "정사각형" },
  { glyph: "±", name: "플러스마이너스" },
  { glyph: "°", name: "각도" },
  { glyph: "×", name: "곱하기(개수)" },
  { glyph: "⌴", name: "카운터보어" },
  { glyph: "⌵", name: "카운터싱크" },
  { glyph: "↧", name: "깊이" },
  { glyph: "⌲", name: "원뿔 테이퍼" },
  { glyph: "⌳", name: "기울기" },
  { glyph: "⌒", name: "호 길이" },
  { glyph: "↔", name: "사이(between)" },
  { glyph: "Ⓜ", name: "MMC" },
  { glyph: "Ⓛ", name: "LMC" },
  { glyph: "Ⓟ", name: "돌출 공차역" },
  { glyph: "Ⓕ", name: "자유 상태" },
  { glyph: "Ⓣ", name: "접평면" },
  { glyph: "Ⓤ", name: "비대칭 공차역" },
  { glyph: "Ⓔ", name: "포락 조건(ISO)" },
  { glyph: "ST", name: "통계적 공차" },
  { glyph: "CF", name: "연속 형체" },
];
