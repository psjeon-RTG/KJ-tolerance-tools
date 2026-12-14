import { describe, expect, it } from "vitest";
import {
  cellText,
  cellsOf,
  defaultFcf,
  deserialize,
  mergeSlideText,
  parseDatum,
  parseTolerance,
  serialize,
  toLine,
  validate,
  type FcfData,
} from "../src/core/fcf";
import { characteristicsFor } from "../src/core/symbols";

const fcf = (p: Partial<FcfData> = {}): FcfData => ({ ...defaultFcf("ASME"), ...p });

describe("규격별 기호 세트", () => {
  it("ASME Y14.5-2018은 12종(동심도·대칭도 없음)", () => {
    const keys = characteristicsFor("ASME").map((c) => c.key);
    expect(keys).toHaveLength(12);
    expect(keys).not.toContain("concentricity");
    expect(keys).not.toContain("symmetry");
  });
  it("ISO 1101은 14종", () => {
    expect(characteristicsFor("ISO")).toHaveLength(14);
  });
});

describe("cellsOf / toLine", () => {
  it("기본 위치도 기입틀", () => {
    expect(toLine(defaultFcf())).toBe("⌖|Ø0.1Ⓜ|A|B|C");
  });
  it("빈 데이텀은 칸을 만들지 않는다", () => {
    const d = fcf({ characteristic: "flatness", diameter: false, modifiers: [], datums: [] });
    expect(toLine(d)).toBe("⏥|0.1");
  });
  it("문자형 수정기호는 띄어 쓰고, 추가 글자를 붙인다", () => {
    const d = fcf({ modifiers: ["M", "P", "ST"], extra: "12" });
    expect(cellText(cellsOf(d)[1])).toBe("Ø0.1ⓂⓅ ST 12");
  });
  it("기호·원형 기호에 크기 배율을 적용한다", () => {
    const [sym, tol] = cellsOf(defaultFcf(), { symbol: 1.5, circled: 1.2 });
    expect(sym.runs[0].scale).toBe(1.5);
    expect(tol.runs).toEqual([
      { text: "Ø0.1", scale: 1 },
      { text: "Ⓜ", scale: 1.2 },
    ]);
  });
  it("데이텀 수정기호", () => {
    const d = fcf({ datums: [{ ref: "A", modifiers: [] }, { ref: "B", modifiers: ["M"] }] });
    expect(toLine(d)).toBe("⌖|Ø0.1Ⓜ|A|BⓂ");
  });
});

describe("슬라이드 글자 해석", () => {
  it("공차 칸", () => {
    expect(parseTolerance("Ø0.2Ⓜ", "ASME")).toEqual({ diameter: true, tolerance: "0.2", modifiers: ["M"], extra: "" });
    expect(parseTolerance("⌀ 0,05 Ⓛ", "ASME")).toEqual({ diameter: true, tolerance: "0.05", modifiers: ["L"], extra: "" });
    expect(parseTolerance("0.1 Ⓟ 12", "ASME")).toEqual({ diameter: false, tolerance: "0.1", modifiers: ["P"], extra: "12" });
    expect(parseTolerance("0.3 CZ", "ISO")?.modifiers).toEqual(["CZ"]);
    expect(parseTolerance("abc", "ASME")).toBeNull();
  });
  it("데이텀 칸", () => {
    expect(parseDatum("A", "ASME")).toEqual({ ref: "A", modifiers: [] });
    expect(parseDatum("A-B Ⓜ", "ASME")).toEqual({ ref: "A-B", modifiers: ["M"] });
    expect(parseDatum("a", "ASME")).toBeNull();
  });
  it("슬라이드 글자 우선: 직접 고친 값이 반영된다", () => {
    const saved = defaultFcf();
    const r = mergeSlideText(saved, { sym: "⌖", tol: "Ø0.2Ⓜ", d1: "A", d2: "B", d3: "D" });
    expect(r.fallbackRoles).toEqual([]);
    expect(r.data.tolerance).toBe("0.2");
    expect(r.data.datums[2].ref).toBe("D");
  });
  it("해석이 안 되는 칸만 저장값을 쓰고 알려준다", () => {
    const r = mergeSlideText(defaultFcf(), { sym: "?", tol: "Ø0.1Ⓜ", d1: "A", d2: "B", d3: "C" });
    expect(r.fallbackRoles).toEqual(["sym"]);
    expect(r.data.characteristic).toBe("position");
  });
  it("저장 → 해석 왕복이 같다", () => {
    const d = fcf({ modifiers: ["M"], datums: [{ ref: "A", modifiers: [] }, { ref: "B", modifiers: ["M"] }, { ref: "", modifiers: [] }] });
    const texts = Object.fromEntries(cellsOf(d).map((c) => [c.role, cellText(c)]));
    expect(mergeSlideText(d, texts).data).toEqual(d);
  });
});

describe("validate", () => {
  it("정상 입력은 경고 없음", () => {
    expect(validate(defaultFcf())).toEqual([]);
  });
  it("형상공차에 데이텀", () => {
    expect(validate(fcf({ characteristic: "flatness", diameter: false, modifiers: [] })).join()).toContain("데이텀을 참조하지");
  });
  it("자세공차에 데이텀 없음", () => {
    const w = validate(fcf({ characteristic: "perpendicularity", datums: [] }));
    expect(w.join()).toContain("데이텀 참조가 필요");
  });
  it("ASME에서 동심도", () => {
    expect(validate(fcf({ characteristic: "concentricity" })).join()).toContain("ASME 규격에 없는");
  });
  it("공차값·데이텀 순서·Ⓜ/Ⓛ 동시", () => {
    const w = validate(
      fcf({ tolerance: "0", modifiers: ["M", "L"], datums: [{ ref: "", modifiers: [] }, { ref: "B", modifiers: [] }] }),
    ).join();
    expect(w).toContain("0보다 큰");
    expect(w).toContain("빈칸 없이");
    expect(w).toContain("함께 쓸 수 없");
  });
});

describe("저장 직렬화", () => {
  it("왕복", () => {
    const d = defaultFcf("ISO");
    expect(deserialize(serialize(d))).toEqual(d);
  });
  it("깨진 값은 null", () => {
    expect(deserialize("{")).toBeNull();
    expect(deserialize(JSON.stringify({ v: 99 }))).toBeNull();
  });
});
