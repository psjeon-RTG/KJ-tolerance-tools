import { describe, expect, it } from "vitest";
import {
  allCells,
  cellText,
  defaultFcf,
  deserialize,
  mergeSlideText,
  parseTopLine,
  sizeText,
  topText,
  validate,
  type FcfData,
} from "../src/core/fcf";
import { layoutDatumSymbol, layoutFcf } from "../src/core/layout";
import { defaultDatumSymbol, validateDatumSymbol } from "../src/core/datumSymbol";

const scale = { symbol: 1.4, circled: 1.5 };
const withAll = (): FcfData => {
  const d = defaultFcf();
  d.size = { enabled: true, prefix: "Ø", nominal: "10", tolType: "sym", tol: "0.1", upper: "0.1", lower: "0" };
  d.notes = { front: "2X", back: "THRU", right: "", bottom: "SEP REQT" };
  return d;
};
const texts = (d: FcfData) => Object.fromEntries(allCells(d, scale).map((c) => [c.role, cellText(c)]));

describe("크기 치수·주석", () => {
  it("대칭 공차", () => {
    expect(sizeText({ ...defaultFcf().size, enabled: true })).toBe("Ø10±0.1");
  });
  it("편측 공차", () => {
    expect(sizeText({ ...defaultFcf().size, enabled: true, tolType: "dev", upper: "0.1", lower: "0.05" })).toBe("Ø10 +0.1/-0.05");
    expect(sizeText({ ...defaultFcf().size, enabled: true, tolType: "dev", upper: "0.1", lower: "0" })).toBe("Ø10 +0.1/0");
  });
  it("위 한 줄 = 앞 주석 + 크기 + 뒤 주석", () => {
    expect(topText(withAll())).toBe("2X Ø10±0.1 THRU");
  });
  it("위 한 줄 해석", () => {
    const s = defaultFcf().size;
    expect(parseTopLine("2X Ø10±0.1 THRU", s)).toMatchObject({ front: "2X", back: "THRU", size: { enabled: true, nominal: "10", tolType: "sym", tol: "0.1" } });
    expect(parseTopLine("4X Ø6.5 +0.2/-0.1", s)).toMatchObject({ front: "4X", back: "", size: { tolType: "dev", upper: "0.2", lower: "0.1" } });
    expect(parseTopLine("R5", s).size).toMatchObject({ prefix: "R", nominal: "5", tolType: "none" });
    expect(parseTopLine("2X THRU", s)).toMatchObject({ front: "2X", back: "THRU", size: { enabled: false } });
  });
});

describe("재편집 왕복(크기·주석·2행 포함)", () => {
  it("복합 기입틀", () => {
    const d = withAll();
    d.structure = "composite";
    expect(mergeSlideText(d, texts(d))).toEqual({ data: d, fallbackRoles: [] });
  });
  it("단일 2개", () => {
    const d = withAll();
    d.structure = "twoSingle";
    d.row2 = { ...d.row2, characteristic: "perpendicularity", diameter: false, modifiers: [] };
    d.notes.right = "참고";
    expect(mergeSlideText(d, texts(d)).data).toEqual(d);
  });
  it("슬라이드에서 크기 치수를 고치면 반영", () => {
    const d = withAll();
    const t = texts(d);
    t.top = "2X Ø12±0.05 THRU";
    const r = mergeSlideText(d, t).data;
    expect(r.size).toMatchObject({ nominal: "12", tol: "0.05" });
  });
});

describe("M1 저장값 호환", () => {
  it("새 항목이 없으면 기본값으로 채움", () => {
    const old = { v: 1, std: "ASME", characteristic: "flatness", diameter: false, tolerance: "0.05", modifiers: [], extra: "", datums: [] };
    const d = deserialize(JSON.stringify(old))!;
    expect(d.structure).toBe("single");
    expect(d.size.enabled).toBe(false);
    expect(d.notes.bottom).toBe("");
  });
});

describe("검사", () => {
  it("복합: 2행 데이텀 순서·공차 크기", () => {
    const d = defaultFcf();
    d.structure = "composite";
    d.row2 = { ...d.row2, tolerance: "0.2", datums: [{ ref: "B", modifiers: [] }, { ref: "", modifiers: [] }, { ref: "", modifiers: [] }] };
    const w = validate(d).join();
    expect(w).toContain("같은 순서로 반복");
    expect(w).toContain("1행보다 작아야");
  });
  it("복합 정상 입력은 경고 없음", () => {
    const d = defaultFcf();
    d.structure = "composite";
    expect(validate(d)).toEqual([]);
  });
  it("크기 치수", () => {
    const d = withAll();
    d.size.tol = "0";
    expect(validate(d).join()).toContain("0보다 커야");
  });
});

describe("배치", () => {
  it("복합: 기호 칸이 두 행 높이, 2행 칸 열 정렬", () => {
    const d = defaultFcf();
    d.structure = "composite";
    const { items } = layoutFcf(d, 12, scale);
    const sym = items.find((i) => i.role === "sym")!;
    const tol = items.find((i) => i.role === "tol")!;
    const tol2 = items.find((i) => i.role === "tol2")!;
    expect(sym.height).toBe(tol.height * 2);
    expect(tol2.left).toBe(tol.left);
    expect(tol2.width).toBe(tol.width);
    expect(tol2.top).toBe(tol.top + tol.height);
  });
  it("위 글자가 있으면 기입틀이 아래로 내려가고, 아래 주석은 기입틀 밑", () => {
    const { items } = layoutFcf(withAll(), 12, scale);
    const top = items.find((i) => i.role === "top")!;
    const sym = items.find((i) => i.role === "sym")!;
    const bottom = items.find((i) => i.role === "bottom")!;
    expect(sym.top).toBe(top.height);
    expect(bottom.top).toBe(sym.top + sym.height);
  });
  it("데이텀 기호: 네모 → 선 → 삼각형", () => {
    const L = layoutDatumSymbol(12);
    expect(L.line.y1).toBe(L.box.top + L.box.height);
    expect(L.triangle.top).toBe(L.line.y2);
    expect(L.height).toBe(L.triangle.top + L.triangle.height);
  });
});

describe("데이텀 기호 검사", () => {
  it("ASME는 I·O·Q 금지", () => {
    expect(validateDatumSymbol({ ...defaultDatumSymbol(), letter: "O" }).join()).toContain("I, O, Q");
    expect(validateDatumSymbol(defaultDatumSymbol())).toEqual([]);
  });
});
