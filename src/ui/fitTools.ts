import { FIT_NAME } from "../core/iso286";
import { evaluatePosition, manualFit, material, type Feature, type Modifier } from "../core/material";
import { angleToLinear, fromLimits, linearToAngle, squareToCircle, toDms, toSymmetric, type LengthBase } from "../core/convert";
import { field, fmt, mountTool, num, readSizeTol, row, select, signed, sizeTolInput, val, type Tool } from "./tools";

const clr = (v: number, pos: string, neg: string) => (v >= 0 ? [pos, fmt(v)] : [neg, fmt(-v)]) as [string, string];

const manual: Tool = {
  id: "manual",
  title: "수동 끼워맞춤",
  build: () => [sizeTolInput("mh", "구멍 기준 크기(mm)", "25", "0.021"), sizeTolInput("ms", "축 기준 크기(mm)", "25", "0.007")],
  compute() {
    const f = manualFit(readSizeTol("mh"), readSizeTol("ms"));
    return {
      headline: FIT_NAME[f.type],
      tone: f.type === "clearance" ? "good" : f.type === "interference" ? "bad" : "ok",
      rows: [
        ["구멍(mm)", `${fmt(f.hole.min)} ~ ${fmt(f.hole.max)}`],
        ["축(mm)", `${fmt(f.shaft.min)} ~ ${fmt(f.shaft.max)}`],
        clr(f.maxClearance, "최대 틈새(mm)", "최소 죔새(mm)"),
        clr(f.minClearance, "최소 틈새(mm)", "최대 죔새(mm)"),
      ],
    };
  },
  note: "최대 틈새 = 최대 구멍 − 최소 축, 최소 틈새 = 최소 구멍 − 최대 축. 음수는 죔새.",
};

const FEATURES: [string, string][] = [["hole", "구멍(내측 형체)"], ["pin", "핀·축(외측 형체)"]];
const MODS: [string, string][] = [["MMC", "MMC Ⓜ"], ["LMC", "LMC Ⓛ"], ["RFS", "RFS(기호 없음)"]];

const mat: Tool = {
  id: "material",
  title: "재료조건 보너스·VC/RC",
  build: () => [
    row(select("형체", "mt-f", FEATURES), select("재료조건", "mt-m", MODS)),
    sizeTolInput("mt", "크기(mm)", "10", "0.2"),
    row(field("기하공차 Ø(mm)", "mt-g", "0.1"), field("실제 크기(mm)", "mt-a", "10.1")),
  ],
  compute() {
    const r = material(val("mt-f") as Feature, readSizeTol("mt"), num("mt-g"), val("mt-m") as Modifier, num("mt-a"));
    return {
      headline: r.sizeOk ? `허용 Ø${fmt(r.allowed)} (Ø${fmt(num("mt-g"))} + 보너스 Ø${fmt(r.bonus)})` : "실제 크기가 공차를 벗어남(크기 불합격)",
      tone: r.sizeOk ? "ok" : "bad",
      rows: [
        ["MMC 크기 / 그때 공차", `${fmt(r.mmc)} / Ø${fmt(r.tolAtMmc)}`],
        ["LMC 크기 / 그때 공차", `${fmt(r.lmc)} / Ø${fmt(r.tolAtLmc)}`],
        ["실효 조건 VC", r.vc === null ? "— (RFS)" : fmt(r.vc)],
        ["결과 조건 RC", r.rc === null ? "— (RFS)" : fmt(r.rc)],
        ["최악 경계(내측 / 외측)", `${fmt(r.inner)} / ${fmt(r.outer)}`],
      ],
    };
  },
  note: "근거: ASME Y14.5-2018 MMC·LMC·VC·RC 정의. 데이텀 이동(datum shift)은 포함하지 않음.",
};

const pos: Tool = {
  id: "position",
  title: "위치도 실측 평가",
  build: () => [
    row(select("형체", "ps-f", FEATURES), select("재료조건", "ps-m", MODS)),
    sizeTolInput("ps", "크기(mm)", "10", "0.2"),
    row(field("위치도 Ø(mm)", "ps-g", "0.1"), field("실제 크기(mm)", "ps-a", "10.1")),
    row(field("기본 X", "ps-bx", "0"), field("기본 Y", "ps-by", "0"), field("측정 X", "ps-mx", "0.03"), field("측정 Y", "ps-my", "0.04")),
  ],
  compute() {
    const r = evaluatePosition(val("ps-f") as Feature, readSizeTol("ps"), num("ps-g"), val("ps-m") as Modifier, num("ps-a"),
      { x: num("ps-bx"), y: num("ps-by") }, { x: num("ps-mx"), y: num("ps-my") });
    return {
      headline: r.pass ? `합격 · 실측 Ø${fmt(r.measured)} ≤ 허용 Ø${fmt(r.allowed)}` : r.sizeOk ? `불합격 · 실측 Ø${fmt(r.measured)} > 허용 Ø${fmt(r.allowed)}` : "불합격 · 크기 공차 벗어남",
      tone: r.pass ? "good" : "bad",
      rows: [["ΔX / ΔY", `${signed(r.dx)} / ${signed(r.dy)}`], ["실측 위치도", `Ø${fmt(r.measured)}`], ["보너스", `Ø${fmt(r.bonus)}`], ["허용 위치도", `Ø${fmt(r.allowed)}`]],
    };
  },
  note: "실측 위치도 = 2·√(ΔX² + ΔY²), 데이텀 정렬 후 좌표. 축 기울기·복합 위치도·데이텀 이동은 별도.",
};

const symTool: Tool = {
  id: "sym",
  title: "편측·비등가 → 양측 공차",
  build: () => [row(field("기준 치수", "cv-n", "10"), field("위 공차(부호 포함)", "cv-u", "+0.2"), field("아래 공차(부호 포함)", "cv-l", "-0.1"))],
  compute() {
    const r = toSymmetric(num("cv-n"), num("cv-u"), num("cv-l"));
    return { headline: `${fmt(r.mean, 6)} ± ${fmt(r.tol, 6)}`, rows: [["최대", fmt(r.max, 6)], ["최소", fmt(r.min, 6)]] };
  },
};

const limTool: Tool = {
  id: "limits",
  title: "한계 치수 → 양측 공차",
  build: () => [row(field("상한 치수", "lm-max", "20"), field("하한 치수", "lm-min", "19.8"))],
  compute() {
    const r = fromLimits(num("lm-max"), num("lm-min"));
    return { headline: `${fmt(r.mean, 6)} ± ${fmt(r.tol, 6)}`, rows: [["공차 폭", fmt(r.max - r.min, 6)]] };
  },
};

const sqTool: Tool = {
  id: "square",
  title: "사각형(±) → 원형 공차역",
  build: () => [row(field("X 방향 ±", "sq-x", "1"), field("Y 방향 ±(같으면 비움)", "sq-y", ""))],
  compute() {
    const x = num("sq-x"), y = Number.isNaN(num("sq-y")) ? x : num("sq-y");
    const r = squareToCircle(x, y);
    return { headline: `내접원 Ø${fmt(r.inscribed, 6)} / 외접원 Ø${fmt(r.circumscribed, 6)}`, rows: [["내접원(보수적)", `Ø${fmt(r.inscribed, 6)} = 2·min(X,Y)`], ["외접원(같은 최대 편차)", `Ø${fmt(r.circumscribed, 6)} = 2·√(X²+Y²)`]] };
  },
};

const angTool: Tool = {
  id: "angle",
  title: "각도 ↔ 선형 변위",
  build: () => [
    row(select("변환 방향", "an-d", [["a2l", "각도 → 변위"], ["l2a", "변위 → 각도"]]), select("길이 기준", "an-b", [["adjacent", "수평 길이 L (tan)"], ["hypotenuse", "빗변 길이 L (sin)"]])),
    row(field("길이 L(mm)", "an-L", "100"), field("각도 θ(°) 또는 변위 d(mm)", "an-v", "1")),
  ],
  compute() {
    const L = num("an-L"), v = num("an-v"), b = val("an-b") as LengthBase;
    if (val("an-d") === "a2l") {
      const d = angleToLinear(L, v, b);
      return { headline: `변위 d = ${fmt(d, 6)} mm`, rows: [["식", b === "adjacent" ? "d = L·tan θ" : "d = L·sin θ"], ["입력 각도", `${v}° (${toDms(v)})`]] };
    }
    const a = linearToAngle(L, v, b);
    return { headline: `각도 θ = ${fmt(a, 6)}°`, rows: [["도분초", toDms(a)], ["식", b === "adjacent" ? "θ = atan(d/L)" : "θ = asin(d/L)"]] };
  },
};

export const TOOL_TABS: { tab: string; tools: Tool[] }[] = [
  { tab: "manual", tools: [manual] },
  { tab: "material", tools: [mat, pos] },
  { tab: "convert", tools: [symTool, limTool, sqTool, angTool] },
];

export function initTools(write: (rows: (string | number)[][]) => Promise<void>, setStatus: (m: string, k?: "ok" | "err") => void) {
  for (const { tab, tools } of TOOL_TABS) {
    const sec = document.getElementById(`tab-${tab}`)!;
    for (const t of tools) mountTool(sec, t, write, setStatus);
  }
}
