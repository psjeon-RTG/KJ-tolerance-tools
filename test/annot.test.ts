import { describe, expect, it } from "vitest";
import { DIRS, datumFeaturePrims, datumTargetPrims, lineBars, needsRotation, normalize, type Prim } from "../src/core/annot";
import { defaultDatumTarget, validateDatumTarget } from "../src/core/datumSymbol";

const f = 12;
const get = <T extends Prim["type"]>(ps: Prim[], type: T) => ps.find((p) => p.type === type) as Extract<Prim, { type: T }>;

describe("데이텀 형체 기호", () => {
  it("아래: 네모 아래 변 가운데에서 수직선, 삼각형 꼭짓점은 위(네모 쪽)", () => {
    const ps = datumFeaturePrims({ letter: "A", dir: "D", leader: 14, filled: true }, f);
    const box = get(ps, "rect"), line = get(ps, "line"), tri = get(ps, "triangle");
    expect(line.x1).toBe(line.x2); // 수직
    expect(line.x1).toBe(box.x + box.w / 2);
    expect(line.y1).toBe(box.y + box.h);
    expect(line.y2 - line.y1).toBe(14);
    expect(tri.apex).toBe("U");
    expect(tri.cy - tri.h / 2).toBe(line.y2); // 꼭짓점이 선 끝에 닿음
  });
  it("위: 삼각형 꼭짓점은 아래", () => {
    expect(get(datumFeaturePrims({ letter: "A", dir: "U", leader: 14, filled: true }, f), "triangle").apex).toBe("D");
  });
  it("위·아래는 회전 없이, 좌우·대각선은 회전 필요", () => {
    const rot = (d: (typeof DIRS)[number]) => datumFeaturePrims({ letter: "A", dir: d, leader: 14, filled: true }, f).some(needsRotation);
    expect(rot("U")).toBe(false);
    expect(rot("D")).toBe(false);
    expect(rot("L")).toBe(true);
    expect(rot("DR")).toBe(true);
  });
  it("대각선은 네모 모서리에서 시작", () => {
    const ps = datumFeaturePrims({ letter: "A", dir: "DR", leader: 10, filled: true }, f);
    const box = get(ps, "rect"), line = get(ps, "line");
    expect([line.x1, line.y1]).toEqual([box.x + box.w, box.y + box.h]);
  });
  it("문자는 항상 네모 안(수평)", () => {
    for (const d of DIRS) expect(get(datumFeaturePrims({ letter: "B", dir: d, leader: 14, filled: true }, f), "rect").text).toBe("B");
  });
});

describe("데이텀 타겟 기호", () => {
  const g = { sizeText: "Ø6", label: "A1", dir: "DL" as const, leader: 32, dashed: false, end: "none" as const };
  it("원 + 가로선 + 위(크기)·아래(문자) + 연결선", () => {
    const ps = datumTargetPrims(g, f);
    expect(ps.map((p) => p.name)).toEqual(["KJ_DTGT:circle", "KJ_DTGT:divider", "KJ_DTGT:size", "KJ_DTGT:label", "KJ_DTGT:line"]);
  });
  it("대각선 연결선은 회전 필요, 수직은 불필요", () => {
    expect(datumTargetPrims(g, f).some(needsRotation)).toBe(true);
    expect(datumTargetPrims({ ...g, dir: "DR" }, f).some(needsRotation)).toBe(true);
    expect(datumTargetPrims({ ...g, dir: "D" }, f).some(needsRotation)).toBe(false);
  });
  it("선 → 사각형 조각: 실선 1개, 점선 여러 개, 각도", () => {
    const solid = lineBars({ type: "line", name: "l", x1: 0, y1: 0, x2: 10, y2: 10, dashed: false });
    expect(solid).toHaveLength(1);
    expect(solid[0].angle).toBe(45);
    expect(solid[0].len).toBeCloseTo(Math.hypot(10, 10));
    expect(solid[0].cx).toBeCloseTo(5);
    expect(lineBars({ type: "line", name: "l", x1: 0, y1: 0, x2: -10, y2: 10, dashed: false })[0].angle).toBe(135);
    const dashed = lineBars({ type: "line", name: "l", x1: 0, y1: 0, x2: 0, y2: 20, dashed: true });
    expect(dashed.length).toBe(4);
    expect(dashed[0].angle).toBe(90);
  });
  it("연결선이 원 둘레에서 시작", () => {
    const ps = datumTargetPrims({ ...g, dir: "R" }, f);
    const c = get(ps, "ellipse"), line = ps.find((p) => p.name === "KJ_DTGT:line") as Extract<Prim, { type: "line" }>;
    expect(line.x1).toBe(c.x + c.w);
    expect(line.y1).toBe(0);
  });
  it("끝단: 점·화살표", () => {
    expect(datumTargetPrims({ ...g, end: "dot" }, f).some((p) => p.type === "dot")).toBe(true);
    const arrow = get(datumTargetPrims({ ...g, dir: "D", end: "arrow" }, f), "triangle");
    expect(arrow.apex).toBe("D");
  });
  it("normalize: 모두 0 이상 좌표", () => {
    const { prims, width, height } = normalize(datumTargetPrims(g, f));
    expect(width).toBeGreaterThan(0);
    expect(height).toBeGreaterThan(0);
    const line = prims.find((p) => p.name === "KJ_DTGT:line") as Extract<Prim, { type: "line" }>;
    expect(Math.min(line.x1, line.x2)).toBeGreaterThanOrEqual(0);
  });
  it("검사", () => {
    expect(validateDatumTarget(defaultDatumTarget())).toEqual([]);
    expect(validateDatumTarget({ ...defaultDatumTarget(), label: "A" }).join()).toContain("번호");
    expect(validateDatumTarget({ ...defaultDatumTarget(), label: "O1" }).join()).toContain("I, O, Q");
  });
});
