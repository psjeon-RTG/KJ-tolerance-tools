import { evaluatePosition, material, type Feature, type Modifier } from "../core/material";
import { angleToLinear, fromLimits, linearToAngle, squareToCircle, toDms, toSymmetric, type LengthBase } from "../core/convert";
import { fixed, floating, type FixedMode } from "../core/fastener";
import { baseFree, baseWall, chainFree, chainWall, gdtAssembly, verdict, type FreeResult, type Range, type WallResult } from "../core/holepin";
import * as B from "../core/toolBlocks";
import { field, fmt, mountTool, num, readSizeTol, row, select, signed, sizeTolInput, val, type Tool } from "./tools";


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

const floatTool: Tool = {
  id: "floating",
  title: "Floating 체결(관통 구멍 + 볼트)",
  build: () => [field("볼트 최대 지름 F(mm)", "fl-F", "6"), sizeTolInput("fl1", "구멍 1 지름(mm)", "6.5", "0.1"), sizeTolInput("fl2", "구멍 2 지름(mm)", "6.3", "0.1")],
  compute() {
    const F = num("fl-F"), a = floating(readSizeTol("fl1"), F), b = floating(readSizeTol("fl2"), F);
    const ok = a.T > 0 && b.T > 0;
    return {
      headline: ok ? `구멍 1 ⌖Ø${fmt(a.T)}Ⓜ / 구멍 2 ⌖Ø${fmt(b.T)}Ⓜ` : "H ≤ F: MMC에서 볼트가 들어가지 않습니다",
      tone: ok ? "good" : "bad",
      rows: [["구멍 1: H − F", `${fmt(a.H)} − ${fmt(F)} = Ø${fmt(a.T)}`], ["구멍 2: H − F", `${fmt(b.H)} − ${fmt(F)} = Ø${fmt(b.T)}`]],
    };
  },
  note: "T = H − F (H: 구멍 MMC, F: 볼트 MMC). 근거: ASME Y14.5-2018 비필수 부록 B. 위치도는 MMC 적용 전제.",
};

function fixedMode(): FixedMode {
  const m = val("fx-mode");
  return m === "basic" ? { kind: "basic" }
    : m === "projected" ? { kind: "projected", plate: readSizeTol("fxp") }
    : m === "noProjection" ? { kind: "noProjection", plate: readSizeTol("fxp"), depth: readSizeTol("fxd") }
    : { kind: "perpendicularity", plate: readSizeTol("fxp"), depth: readSizeTol("fxd"), T3: num("fx-t3") };
}

const FIXED_MODES: [string, string][] = [["basic", "기본(핀·스터드 돌출)"], ["projected", "Ⓟ 돌출 공차역 사용(나사·다웰 구멍)"], ["noProjection", "Ⓟ 미사용"], ["perpendicularity", "Ⓟ 미사용 + 직각도 정밀화"]];
const fixedTool: Tool = {
  id: "fixed",
  title: "Fixed 체결(고정 핀·나사)",
  build: () => [
    select("방식", "fx-mode", FIXED_MODES),
    sizeTolInput("fxh", "구멍 지름(mm)", "6.5", "0.1"),
    sizeTolInput("fxf", "체결구 지름(mm, 볼트는 호칭·공차 0)", "6", "0"),
    field("구멍 T1 배분 값 Ø(mm)", "fx-t1", "0.2"),
    sizeTolInput("fxp", "상대 부품 두께 P(mm)", "20", "0.2"),
    sizeTolInput("fxd", "체결 깊이 D(mm)", "10", "0.2"),
    field("직각도 T3 Ø(mm)", "fx-t3", "0.02"),
  ],
  compute() {
    const m = val("fx-mode");
    const show = (prefix: string, on: boolean) => {
      const n = document.getElementById(`${prefix}-nom`)?.closest("div.row")?.parentElement as HTMLElement | null;
      if (n) n.hidden = !on;
    };
    show("fxp", m !== "basic");
    show("fxd", m === "noProjection" || m === "perpendicularity");
    (document.getElementById("fx-t3")!.parentElement as HTMLElement).hidden = m !== "perpendicularity";
    const mode = fixedMode();
    const r = fixed(readSizeTol("fxh"), readSizeTol("fxf"), num("fx-t1"), mode);
    const t2 = `⌖Ø${fmt(r.T2, 6)}` + (r.projection !== undefined ? `Ⓟ${fmt(r.projection)}` : "") + "Ⓜ";
    const rows: [string, string][] = [["H − F", `${fmt(r.H)} − ${fmt(r.F)} = ${fmt(r.total)}`], ["구멍 T1", `⌖Ø${fmt(r.T1)}Ⓜ`], ["체결구 쪽 T2", t2], ["식", r.formula]];
    if (r.P !== undefined) rows.push(["P(최대 두께)", fmt(r.P)]);
    if (r.D !== undefined) rows.push(["D(최소 깊이)", fmt(r.D)]);
    if (r.T3 !== undefined) rows.push(["직각도 T3", `⟂Ø${fmt(r.T3)}`]);
    for (const w of r.warnings) rows.push(["주의", w]);
    return { headline: `T2 = ${t2}`, tone: r.T2 > 0 && !r.warnings.length ? "good" : "bad", rows };
  },
  note: "근거: ASME Y14.5-2018 비필수 부록 B. Ⓟ 미사용: T1 + T2(1 + 2P/D) = H − F, 직각도 정밀화: T1 + T2 + 2P·T3/D = H − F.",
};

const rg = (r: Range) => `${fmt(r.min)} ~ ${fmt(r.max)}`;
const tone = (v: number) => (v > 0 ? "good" : v < 0 ? "bad" : "ok") as "good" | "bad" | "ok";
const hpSizes = (p: string) => [sizeTolInput(`${p}h`, "구멍 지름 Ø(mm)", "10", "0.2"), sizeTolInput(`${p}p`, "핀 지름 Ø(mm)", "9", "0.2")];
const freeOut = (r: FreeResult) => ({
  headline: `편측 ${verdict(r.oneSide)} ${signed(r.oneSide)} / 양측 ${verdict(r.bothSides)} ${signed(r.bothSides)}`,
  tone: tone(r.oneSide),
  rows: [
    ["지름 틈새(최소 구멍 − 최대 핀)", fmt(r.c)],
    ["구멍 중심거리(mm)", rg(r.holeSpacing)],
    ["핀 중심거리(mm)", rg(r.pinSpacing)],
    ["중심거리 최대 어긋남", fmt(r.mismatch)],
    ["편측(한쪽으로 몰 때) = 틈새 − 어긋남", signed(r.oneSide)],
    ["양측(균등 배분) = 편측 ÷ 2", signed(r.bothSides)],
  ] as [string, string][],
});
const wallOut = (r: WallResult) => ({
  headline: r.pairs.map((p, i) => `${i ? "둘째" : "첫째"} ${verdict(p.margin)} ${signed(p.margin)}`).join(" / "),
  tone: tone(r.worst),
  rows: [
    ["반경 틈새(최소 구멍 − 최대 핀) ÷ 2", fmt(r.c / 2)],
    ...r.pairs.flatMap((p, i) => {
      const n = i ? "둘째" : "첫째";
      return [
        [`${n} 구멍 위치(벽→중심)`, rg(p.hole)],
        [`${n} 핀 위치(벽→중심)`, rg(p.pin)],
        [`${n} 여유 = 반경 틈새 − 어긋남 ${fmt(p.mismatch)}`, signed(p.margin)],
      ];
    }),
  ] as [string, string][],
});

const hpChain: Tool = {
  id: "hp-chain",
  title: "치수공차 Chain(자유 이동 조립)",
  build: () => [...hpSizes("hc"), sizeTolInput("hcdh", "구멍 중심거리(mm)", "50", "0.2"), sizeTolInput("hcdp", "핀 중심거리(mm)", "50", "0.2")],
  compute: () => freeOut(chainFree(readSizeTol("hch"), readSizeTol("hcp"), readSizeTol("hcdh"), readSizeTol("hcdp"))),
  note: "두 핀이 각자 구멍 안에서 움직일 수 있는 조립. 편측 여유 = (최소 구멍 − 최대 핀) − 중심거리 최대 어긋남. 음수 = 간섭(조립 불가 가능).",
};
const hpBase: Tool = {
  id: "hp-base",
  title: "치수공차 Base Line(자유 이동 조립)",
  build: () => [
    ...hpSizes("hb"),
    sizeTolInput("hbhl", "구멍 왼쪽 중심(기준면→, mm)", "25", "0.2"), sizeTolInput("hbhr", "구멍 오른쪽 중심(mm)", "75", "0.2"),
    sizeTolInput("hbpl", "핀 왼쪽 중심(mm)", "25", "0.2"), sizeTolInput("hbpr", "핀 오른쪽 중심(mm)", "75", "0.2"),
  ],
  compute: () => freeOut(baseFree(readSizeTol("hbh"), readSizeTol("hbp"), readSizeTol("hbhl"), readSizeTol("hbhr"), readSizeTol("hbpl"), readSizeTol("hbpr"))),
  note: "중심거리 = 오른쪽 − 왼쪽, 공차는 두 치수 공차의 합. 같은 값이라도 Chain보다 어긋남이 커집니다.",
};
const hpChainWall: Tool = {
  id: "hp-chain-wall",
  title: "치수공차 Chain(한쪽 벽 기준 조립)",
  build: () => [
    ...hpSizes("hw"),
    sizeTolInput("hwhf", "벽→첫 구멍 중심(mm)", "25", "0.2"), sizeTolInput("hwhd", "구멍 중심거리(mm)", "50", "0.2"),
    sizeTolInput("hwpf", "벽→첫 핀 중심(mm)", "25", "0.2"), sizeTolInput("hwpd", "핀 중심거리(mm)", "50", "0.2"),
  ],
  compute: () => wallOut(chainWall(readSizeTol("hwh"), readSizeTol("hwp"), readSizeTol("hwhf"), readSizeTol("hwhd"), readSizeTol("hwpf"), readSizeTol("hwpd"))),
  note: "두 부품을 같은 벽에 붙여 조립. 쌍마다 여유 = (최소 구멍 − 최대 핀)/2 − 벽→중심 최대 어긋남. 둘째 위치 = 첫 위치 + 중심거리(공차 누적).",
};
const hpBaseWall: Tool = {
  id: "hp-base-wall",
  title: "치수공차 Base Line(한쪽 벽 기준 조립)",
  build: () => [
    ...hpSizes("hx"),
    sizeTolInput("hxhl", "벽→왼쪽 구멍(mm)", "25", "0.2"), sizeTolInput("hxhr", "벽→오른쪽 구멍(mm)", "75", "0.2"),
    sizeTolInput("hxpl", "벽→왼쪽 핀(mm)", "25", "0.2"), sizeTolInput("hxpr", "벽→오른쪽 핀(mm)", "75", "0.2"),
  ],
  compute: () => wallOut(baseWall(readSizeTol("hxh"), readSizeTol("hxp"), readSizeTol("hxhl"), readSizeTol("hxhr"), readSizeTol("hxpl"), readSizeTol("hxpr"))),
  note: "벽에서 각 중심을 직접 지정. 쌍마다 여유 = (최소 구멍 − 최대 핀)/2 − 벽→중심 최대 어긋남.",
};
const hpGdt: Tool = {
  id: "hp-gdt",
  title: "GD&T 위치도(2개 크기 형체·패턴)",
  build: () => [
    field("구멍·핀 개수(쌍)", "hg-n", "2"),
    select("구멍 재료조건", "hg-hm", MODS), sizeTolInput("hgh", "구멍 지름 Ø(mm)", "9", "0.2"), field("구멍 위치도 Ø(mm)", "hg-ht", "0.3"),
    select("핀 재료조건", "hg-pm", MODS), sizeTolInput("hgp", "핀 지름 Ø(mm)", "9", "0.2"), field("핀 위치도 Ø(mm)", "hg-pt", "0.3"),
  ],
  compute() {
    const n = Math.max(1, Math.round(num("hg-n")) || 2);
    const r = gdtAssembly(
      { size: readSizeTol("hgh"), pos: num("hg-ht"), mod: val("hg-hm") as Modifier },
      { size: readSizeTol("hgp"), pos: num("hg-pt"), mod: val("hg-pm") as Modifier },
    );
    return {
      headline: `${n}쌍 동시 ${verdict(r.oneSide)}: 편측 ${signed(r.oneSide)} / 양측 ${signed(r.bothSides)}`,
      tone: tone(r.oneSide),
      rows: [
        ["구멍 최악 내측 경계", `${fmt(r.holeBoundary)} (최대 위치도 Ø${fmt(r.holeTolMax)})`],
        ["핀 최악 외측 경계", `${fmt(r.pinBoundary)} (최대 위치도 Ø${fmt(r.pinTolMax)})`],
        ["편측(지름) = 구멍 경계 − 핀 경계", signed(r.oneSide)],
        ["양측(반경) = 편측 ÷ 2", signed(r.bothSides)],
      ],
    };
  },
  note: "공통 데이텀 A·B·C 정렬, 구멍·핀 기본 위치 일치, 데이텀 이동·축 기울기 제외. 구멍 경계: MMC·RFS = 최소 구멍 − t, LMC = 최소 구멍 − (t + 크기 공차 폭). 핀은 반대. 같은 패턴이면 개수와 관계없이 모든 쌍이 같은 조건이라 동시에 성립합니다. 근거: ASME Y14.5-2018 1.3(VC·RC).",
};

// 시트 블록: 작업창 입력값으로 채운 블록(입력 셀 + 엑셀 수식)
const sq = () => {
  const x = num("sq-x");
  return { x, y: Number.isNaN(num("sq-y")) ? x : num("sq-y") };
};
mat.block = (o) => B.materialBlock(o, val("mt-f") as Feature, readSizeTol("mt"), num("mt-g"), val("mt-m") as Modifier, num("mt-a"));
pos.block = (o) =>
  B.positionBlock(o, val("ps-f") as Feature, readSizeTol("ps"), num("ps-g"), val("ps-m") as Modifier, num("ps-a"), { x: num("ps-bx"), y: num("ps-by") }, { x: num("ps-mx"), y: num("ps-my") });
symTool.block = (o) => B.symBlock(o, { nominal: num("cv-n"), upper: num("cv-u"), lower: num("cv-l") });
limTool.block = (o) => B.limitsBlock(o, num("lm-max"), num("lm-min"));
sqTool.block = (o) => B.squareBlock(o, sq().x, sq().y);
angTool.block = (o) => {
  const L = num("an-L"), v = num("an-v"), b = val("an-b") as LengthBase;
  return val("an-d") === "a2l" ? B.angleBlock(o, L, b, v, angleToLinear(L, v, b)) : B.angleBlock(o, L, b, linearToAngle(L, v, b), v);
};
floatTool.block = (o) => B.floatingBlock(o, num("fl-F"), readSizeTol("fl1"), readSizeTol("fl2"));
fixedTool.block = (o) => B.fixedBlock(o, readSizeTol("fxh"), readSizeTol("fxf"), num("fx-t1"), fixedMode());
hpChain.block = (o) => B.chainFreeBlock(o, readSizeTol("hch"), readSizeTol("hcp"), readSizeTol("hcdh"), readSizeTol("hcdp"));
hpBase.block = (o) => B.baseFreeBlock(o, readSizeTol("hbh"), readSizeTol("hbp"), readSizeTol("hbhl"), readSizeTol("hbhr"), readSizeTol("hbpl"), readSizeTol("hbpr"));
hpChainWall.block = (o) => B.chainWallBlock(o, readSizeTol("hwh"), readSizeTol("hwp"), readSizeTol("hwhf"), readSizeTol("hwhd"), readSizeTol("hwpf"), readSizeTol("hwpd"));
hpBaseWall.block = (o) => B.baseWallBlock(o, readSizeTol("hxh"), readSizeTol("hxp"), readSizeTol("hxhl"), readSizeTol("hxhr"), readSizeTol("hxpl"), readSizeTol("hxpr"));
hpGdt.block = (o) =>
  B.gdtBlock(o, Math.max(1, Math.round(num("hg-n")) || 2), { size: readSizeTol("hgh"), pos: num("hg-ht"), mod: val("hg-hm") as Modifier }, { size: readSizeTol("hgp"), pos: num("hg-pt"), mod: val("hg-pm") as Modifier });

export const TOOL_TABS: { tab: string; tools: Tool[] }[] = [
  { tab: "material", tools: [mat, pos] },
  { tab: "convert", tools: [symTool, limTool, sqTool, angTool] },
  { tab: "fastener", tools: [floatTool, fixedTool] },
  { tab: "holepin", tools: [hpChain, hpBase, hpChainWall, hpBaseWall, hpGdt] },
];

export function initTools(setStatus: (m: string, k?: "ok" | "err") => void) {
  for (const { tab, tools } of TOOL_TABS) {
    const sec = document.getElementById(`tab-${tab}`)!;
    for (const t of tools) mountTool(sec, t, setStatus);
  }
}
