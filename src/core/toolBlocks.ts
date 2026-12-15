/**
 * 계산 도구(공차 변환·재료조건·위치도·체결·홀/핀)의 시트 블록.
 * 같은 틀(form): 제목 / 크기 행(기준 치수·아래·위 → 최소·최대) / 값 행(값 + 설명) / 수식 행 / 판정.
 * 수식은 엑셀 기본 함수만 쓴다. 계산 엔진(convert·material·fastener·holepin)과 같은 식.
 */
import { clrFormat, digitsFor, mmFormat, type BCell, type Block, type Kind, type Origin, colName } from "./sheetBlock";
import type { Feature, Modifier, SizeTol } from "./material";
import type { LengthBase } from "./convert";
import type { FixedMode } from "./fastener";

type Item =
  /** 크기 행: {id.nom} {id.lo} {id.up} {id.min} {id.max} */
  | { t: "st"; id: string; label: string; v: SizeTol }
  /** 입력 값 행: {id} */
  | { t: "in"; id: string; label: string; v: number | string; desc?: string; nf?: string }
  /** 수식 행: f 안의 {id} 를 주소로 바꾼다 */
  | { t: "f"; id: string; label: string; f: string; desc?: string; key?: boolean; clr?: boolean; nf?: string; text?: boolean }
  /** 판정 행(조건부 색) */
  | { t: "judge"; id: string; label: string; f: string };

export interface FormBlock extends Block {
  /** 결과 위치(블록 기준 [행, 열]) — 검증용 */
  refs: Record<string, [number, number]>;
}

const W = 6;

export function form(o: Origin, title: string, items: Item[], extraDigits: number[] = []): FormBlock {
  const nums: number[] = [...extraDigits];
  for (const it of items) {
    if (it.t === "st") nums.push(it.v.nominal, it.v.upper, it.v.lower, it.v.nominal + it.v.upper, it.v.nominal + it.v.lower);
    if (it.t === "in" && typeof it.v === "number" && !it.nf) nums.push(it.v);
  }
  const d = digitsFor(nums);
  const MM = mmFormat(d), CLR = clrFormat(d);
  const cells: (BCell | null)[][] = [[{ v: title, k: "title" }, null, null, null, null, null]];
  const merges: [number, number, number, number][] = [[0, 0, 1, W]];
  const judges: [number, number, number, number][] = [];
  const refs: Record<string, [number, number]> = {};
  // 1차: 위치 정하기(수식이 뒤 행을 참조할 수도 있으므로)
  const rows: { it: Item | "head"; r: number }[] = [];
  let r = 1;
  items.forEach((it, i) => {
    if (it.t === "st" && (i === 0 || items[i - 1].t !== "st")) rows.push({ it: "head", r: r++ });
    rows.push({ it, r });
    if (it.t === "st") {
      ["nom", "lo", "up", "min", "max"].forEach((k, j) => (refs[`${it.id}.${k}`] = [r, 1 + j]));
    } else refs[it.id] = [r, 1];
    r++;
  });
  const addr = (id: string) => {
    const p = refs[id];
    if (!p) throw new Error(`블록 정의 오류: ${id}`);
    return colName(o.col + p[1]) + (o.row + p[0] + 1);
  };
  const fx = (f: string) => "=" + f.replace(/\{([\w.]+)\}/g, (_, id: string) => addr(id));
  const desc = (row: number, text = ""): BCell[] => {
    merges.push([row, 2, 1, W - 2]);
    return [{ v: text, k: "desc" }];
  };
  for (const { it, r: row } of rows) {
    if (it === "head") {
      cells.push(["구분", "기준 치수", "아래 공차(−)", "위 공차(+)", "최소", "최대"].map((v) => ({ v, k: "head" as Kind })));
      continue;
    }
    const label: BCell = { v: it.label, k: "label" };
    if (it.t === "st") {
      const a = (k: string) => addr(`${it.id}.${k}`);
      cells.push([
        label,
        { v: it.v.nominal, k: "input", nf: MM },
        { v: it.v.lower, k: "input", nf: MM },
        { v: it.v.upper, k: "input", nf: MM },
        { v: `=${a("nom")}+${a("lo")}`, k: "calc", nf: MM },
        { v: `=${a("nom")}+${a("up")}`, k: "calc", nf: MM },
      ]);
    } else if (it.t === "in") {
      cells.push([label, { v: it.v, k: "input", nf: typeof it.v === "number" ? (it.nf ?? MM) : undefined }, ...desc(row, it.desc), null, null, null]);
    } else if (it.t === "f") {
      const nf = it.text ? undefined : it.nf ?? (it.clr ? CLR : MM);
      cells.push([label, { v: fx(it.f), k: it.key ? "key" : "calc", nf }, ...desc(row, it.desc), null, null, null]);
    } else {
      cells.push([label, { v: fx(it.f), k: "judge" }, null, null, null, null]);
      merges.push([row, 1, 1, W - 1]);
      judges.push([row, 1, 1, W - 1]);
    }
  }
  return { cells, merges, judges, refs };
}

/** 판정 수식: v > 0 여유, < 0 간섭, 0 경계 접촉 */
const verdictF = (id: string) => `IF(ROUND({${id}},6)>0,"여유",IF(ROUND({${id}},6)<0,"간섭","경계 접촉"))`;

/* ---------------- 공차 변환·각도 ---------------- */

export function symBlock(o: Origin, v: SizeTol): FormBlock {
  return form(o, "편측·비등가 → 양측 공차 (단위 mm)", [
    { t: "st", id: "s", label: "치수", v },
    { t: "f", id: "mean", label: "중앙값", f: "({s.min}+{s.max})/2", desc: "(최소 + 최대) ÷ 2", key: true },
    { t: "f", id: "tol", label: "± 공차", f: "({s.max}-{s.min})/2", desc: "(최대 − 최소) ÷ 2", key: true },
    { t: "f", id: "txt", label: "도면 표기", f: `TEXT({mean},"0.0##")&" ± "&TEXT({tol},"0.0##")`, text: true, desc: "중앙값 ± 공차" },
  ], [(v.upper + v.lower) / 2, (v.upper - v.lower) / 2]);
}

export function limitsBlock(o: Origin, max: number, min: number): FormBlock {
  return form(o, "한계 치수 → 양측 공차 (단위 mm)", [
    { t: "in", id: "max", label: "상한 치수", v: max },
    { t: "in", id: "min", label: "하한 치수", v: min },
    { t: "f", id: "mean", label: "중앙값", f: "({min}+{max})/2", desc: "(상한 + 하한) ÷ 2", key: true },
    { t: "f", id: "tol", label: "± 공차", f: "({max}-{min})/2", desc: "(상한 − 하한) ÷ 2", key: true },
    { t: "f", id: "w", label: "공차 폭", f: "{max}-{min}", desc: "상한 − 하한" },
    { t: "f", id: "txt", label: "도면 표기", f: `TEXT({mean},"0.0##")&" ± "&TEXT({tol},"0.0##")`, text: true, desc: "중앙값 ± 공차" },
  ], [(max + min) / 2, (max - min) / 2]);
}

export function squareBlock(o: Origin, x: number, y: number): FormBlock {
  return form(o, "사각형(±) → 원형 공차역 (단위 mm)", [
    { t: "in", id: "x", label: "X 방향 ±", v: x },
    { t: "in", id: "y", label: "Y 방향 ±", v: y, desc: "X와 같으면 같은 값" },
    { t: "f", id: "in", label: "내접원 Ø", f: "2*MIN({x},{y})", desc: "2·min(X, Y) — 사각형 안에 들어가는 원(보수적)", key: true },
    { t: "f", id: "out", label: "외접원 Ø", f: "2*SQRT({x}^2+{y}^2)", desc: "2·√(X² + Y²) — 사각형과 같은 최대 편차", key: true, nf: "0.000000" },
  ]);
}

export function angleBlock(o: Origin, L: number, base: LengthBase, deg: number, d: number): FormBlock {
  return form(o, "각도 ↔ 선형 변위 (단위 mm, °)", [
    { t: "in", id: "L", label: "길이 L", v: L },
    { t: "in", id: "b", label: "길이 기준", v: base === "hypotenuse" ? "빗변" : "수평", desc: "수평: tan, 빗변: sin (글자 '수평' 또는 '빗변')" },
    { t: "in", id: "a", label: "각도 θ(°)", v: deg, nf: "0.0#####" },
    { t: "f", id: "d", label: "→ 변위 d", f: `IF({b}="빗변",{L}*SIN(RADIANS({a})),{L}*TAN(RADIANS({a})))`, desc: "수평 d = L·tanθ, 빗변 d = L·sinθ", key: true, nf: "0.000000" },
    { t: "in", id: "d0", label: "변위 d", v: d, nf: "0.0#####" },
    { t: "f", id: "a0", label: "→ 각도 θ(°)", f: `DEGREES(IF({b}="빗변",ASIN({d0}/{L}),ATAN({d0}/{L})))`, desc: "수평 θ = atan(d/L), 빗변 θ = asin(d/L)", key: true, nf: "0.000000" },
    { t: "f", id: "sec", label: "총 초(″)", f: "ROUND(ABS({a0})*3600,2)", nf: "0.##", desc: "|θ| × 3600, 0.01″ 반올림" },
    { t: "f", id: "dms", label: "도분초", f: `IF({a0}<0,"−","")&INT({sec}/3600)&"° "&INT(MOD({sec},3600)/60)&"′ "&TEXT(MOD({sec},60),"0.##")&"″"`, text: true },
  ]);
}

/* ---------------- 재료조건·위치도 ---------------- */

const featText = (f: Feature) => (f === "hole" ? "구멍" : "핀");

function materialItems(f: Feature, s: SizeTol, geo: number, mod: Modifier, actual: number, geoLabel: string): Item[] {
  return [
    { t: "in", id: "f", label: "형체", v: featText(f), desc: "'구멍'(내측 형체) 또는 '핀'(외측 형체)" },
    { t: "in", id: "m", label: "재료조건", v: mod, desc: "'MMC', 'LMC', 'RFS'" },
    { t: "st", id: "s", label: "크기", v: s },
    { t: "in", id: "g", label: geoLabel, v: geo },
    { t: "in", id: "a", label: "실제 크기", v: actual },
    { t: "f", id: "mmc", label: "MMC 크기", f: `IF({f}="구멍",{s.min},{s.max})`, desc: "구멍 = 최소, 핀 = 최대" },
    { t: "f", id: "lmc", label: "LMC 크기", f: `IF({f}="구멍",{s.max},{s.min})`, desc: "구멍 = 최대, 핀 = 최소" },
    { t: "f", id: "ok", label: "크기 판정", f: `IF(AND({a}>={s.min}-1E-9,{a}<={s.max}+1E-9),"합격","불합격")`, text: true, desc: "최소 ≤ 실제 ≤ 최대" },
    {
      t: "f", id: "bonus", label: "보너스", desc: "MMC(LMC)에서 실제 크기가 멀어진 만큼, RFS·크기 불합격은 0",
      f: `IF(OR({m}="RFS",{ok}<>"합격"),0,MAX(0,IF(({f}="구멍")=({m}="MMC"),1,-1)*({a}-IF({m}="MMC",{mmc},{lmc}))))`,
    },
    { t: "f", id: "allow", label: "허용 공차 Ø", f: "{g}+{bonus}", desc: "기하공차 + 보너스", key: true },
    { t: "f", id: "tm", label: "MMC일 때 공차", f: `IF({m}="LMC",{g}+ABS({lmc}-{mmc}),{g})`, desc: "LMC 지정이면 + 크기 공차 폭" },
    { t: "f", id: "tl", label: "LMC일 때 공차", f: `IF({m}="MMC",{g}+ABS({lmc}-{mmc}),{g})`, desc: "MMC 지정이면 + 크기 공차 폭" },
    { t: "f", id: "inner", label: "최악 내측 경계", f: `IF({f}="구멍",{mmc}-{tm},{lmc}-{tl})` },
    { t: "f", id: "outer", label: "최악 외측 경계", f: `IF({f}="구멍",{lmc}+{tl},{mmc}+{tm})` },
  ];
}

export function materialBlock(o: Origin, f: Feature, s: SizeTol, geo: number, mod: Modifier, actual: number): FormBlock {
  return form(o, "재료조건 보너스·VC/RC (단위 mm, ASME Y14.5-2018)", [
    ...materialItems(f, s, geo, mod, actual, "기하공차 Ø"),
    { t: "f", id: "vc", label: "실효 조건 VC", f: `IF({m}="RFS","—",IF(({f}="구멍")=({m}="MMC"),{inner},{outer}))`, desc: "MMC 지정: 구멍 내측·핀 외측 / LMC 지정: 반대", key: true },
    { t: "f", id: "rc", label: "결과 조건 RC", f: `IF({m}="RFS","—",IF(({f}="구멍")=({m}="MMC"),{outer},{inner}))`, desc: "VC의 반대쪽 경계", key: true },
  ]);
}

export function positionBlock(o: Origin, f: Feature, s: SizeTol, geo: number, mod: Modifier, actual: number, basic: { x: number; y: number }, meas: { x: number; y: number }): FormBlock {
  return form(o, "위치도 실측 평가 (단위 mm, ASME Y14.5-2018)", [
    ...materialItems(f, s, geo, mod, actual, "위치도 Ø"),
    { t: "in", id: "bx", label: "기본 X", v: basic.x },
    { t: "in", id: "by", label: "기본 Y", v: basic.y },
    { t: "in", id: "mx", label: "측정 X", v: meas.x },
    { t: "in", id: "my", label: "측정 Y", v: meas.y, desc: "데이텀 정렬 후 좌표" },
    { t: "f", id: "meas", label: "실측 위치도 Ø", f: "2*SQRT(({mx}-{bx})^2+({my}-{by})^2)", desc: "2·√(ΔX² + ΔY²)", key: true },
    { t: "judge", id: "pass", label: "판정", f: `IF(AND({ok}="합격",{meas}<={allow}+1E-9),"합격","불합격")` },
  ]);
}

/* ---------------- 체결(ASME 부록 B) ---------------- */

export function floatingBlock(o: Origin, F: number, h1: SizeTol, h2: SizeTol): FormBlock {
  return form(o, "Floating 체결: T = H − F (단위 mm, ASME Y14.5-2018 부록 B)", [
    { t: "in", id: "F", label: "볼트 최대 지름 F", v: F },
    { t: "st", id: "h1", label: "구멍 1 지름", v: h1 },
    { t: "st", id: "h2", label: "구멍 2 지름", v: h2 },
    { t: "f", id: "t1", label: "구멍 1 위치도 Ø", f: "{h1.min}-{F}", desc: "구멍 1 MMC(최소) − F, Ⓜ 적용", key: true, clr: true },
    { t: "f", id: "t2", label: "구멍 2 위치도 Ø", f: "{h2.min}-{F}", desc: "구멍 2 MMC(최소) − F, Ⓜ 적용", key: true, clr: true },
    { t: "judge", id: "ok", label: "판정", f: `IF(AND({t1}>0,{t2}>0),"조립 가능","조립 불가")` },
  ]);
}

export function fixedBlock(o: Origin, hole: SizeTol, fast: SizeTol, T1: number, mode: FixedMode): FormBlock {
  const items: Item[] = [
    { t: "st", id: "h", label: "구멍 지름", v: hole },
    { t: "st", id: "fs", label: "체결구 지름", v: fast },
  ];
  if (mode.kind !== "basic") items.push({ t: "st", id: "p", label: "상대 부품 두께 P", v: mode.plate });
  if (mode.kind === "noProjection" || mode.kind === "perpendicularity") items.push({ t: "st", id: "dp", label: "체결 깊이 D", v: mode.depth });
  items.push({ t: "in", id: "T1", label: "구멍 T1 배분 Ø", v: T1, desc: "구멍 쪽에 줄 위치도" });
  if (mode.kind === "perpendicularity") items.push({ t: "in", id: "T3", label: "직각도 T3 Ø", v: mode.T3 });
  items.push(
    { t: "f", id: "H", label: "H (구멍 MMC)", f: "{h.min}" },
    { t: "f", id: "F", label: "F (체결구 MMC)", f: "{fs.max}" },
    { t: "f", id: "tot", label: "H − F", f: "{H}-{F}", desc: "두 부품이 나눠 쓸 전체", clr: true },
  );
  const t2: Record<FixedMode["kind"], [string, string]> = {
    basic: ["{tot}-{T1}", "T2 = H − F − T1"],
    projected: ["{tot}-{T1}", "T2 = H − F − T1, Ⓟ 높이 = P 최대"],
    noProjection: ["({tot}-{T1})/(1+2*{p.max}/{dp.min})", "T2 = (H − F − T1) / (1 + 2P/D), P 최대·D 최소"],
    perpendicularity: ["{tot}-{T1}-2*{p.max}*{T3}/{dp.min}", "T2 = H − F − T1 − 2P·T3/D"],
  };
  const [f2, d2] = t2[mode.kind];
  const exact = mode.kind === "noProjection" || mode.kind === "perpendicularity";
  items.push({ t: "f", id: "T2", label: "체결구 쪽 T2 Ø", f: f2, desc: d2, key: true, clr: true, nf: exact ? "0.000000;[Red]-0.000000" : undefined });
  const proj = mode.kind === "projected" ? `&"Ⓟ"&TEXT({p.max},"0.0##")` : "";
  items.push({ t: "f", id: "fcf", label: "T2 표기", f: `"⌖Ø"&TEXT({T2},"${exact ? "0.000###" : "0.0##"}")${proj}&"Ⓜ"`, text: true });
  const warn = [`IF({tot}<=0,"H ≤ F: MMC에서 체결구가 안 들어감 ","")`, `IF({T1}>{tot},"T1 > H − F ","")`];
  if (mode.kind === "perpendicularity") warn.push(`IF({T3}>{T2},"직각도 T3 > T2","")`);
  items.push({ t: "f", id: "warn", label: "주의", f: warn.join("&"), text: true });
  items.push({ t: "judge", id: "ok", label: "판정", f: `IF(AND({T2}>0,{warn}=""),"조립 가능","조립 불가")` });
  const title = { basic: "기본", projected: "Ⓟ 돌출 공차역", noProjection: "Ⓟ 미사용", perpendicularity: "Ⓟ 미사용 + 직각도" }[mode.kind];
  return form(o, `Fixed 체결 (${title}, 단위 mm, ASME Y14.5-2018 부록 B)`, items, [T1]);
}

/* ---------------- 홀/핀 간섭 ---------------- */

const sizes = (h: SizeTol, p: SizeTol): Item[] => [
  { t: "st", id: "h", label: "구멍 지름 Ø", v: h },
  { t: "st", id: "p", label: "핀 지름 Ø", v: p },
];
const freeTail = (): Item[] => [
  { t: "f", id: "c", label: "지름 틈새", f: "{h.min}-{p.max}", desc: "최소 구멍 − 최대 핀", clr: true },
  { t: "f", id: "mis", label: "중심거리 최대 어긋남", f: "MAX({hs.max}-{ps.min},{ps.max}-{hs.min})" },
  { t: "f", id: "one", label: "편측 여유", f: "{c}-{mis}", desc: "한쪽으로 몰 때 = 틈새 − 어긋남", key: true, clr: true },
  { t: "f", id: "both", label: "양측 여유", f: "{one}/2", desc: "균등 배분 = 편측 ÷ 2", key: true, clr: true },
  { t: "judge", id: "v", label: "판정", f: verdictF("one") },
];

export function chainFreeBlock(o: Origin, h: SizeTol, p: SizeTol, hd: SizeTol, pd: SizeTol): FormBlock {
  return form(o, "홀/핀 Chain (자유 이동 조립, 단위 mm)", [
    ...sizes(h, p),
    { t: "st", id: "hs", label: "구멍 중심거리", v: hd },
    { t: "st", id: "ps", label: "핀 중심거리", v: pd },
    ...freeTail(),
  ]);
}

export function baseFreeBlock(o: Origin, h: SizeTol, p: SizeTol, hL: SizeTol, hR: SizeTol, pL: SizeTol, pR: SizeTol): FormBlock {
  return form(o, "홀/핀 Base Line (자유 이동 조립, 단위 mm)", [
    ...sizes(h, p),
    { t: "st", id: "hl", label: "구멍 왼쪽 중심", v: hL },
    { t: "st", id: "hr", label: "구멍 오른쪽 중심", v: hR },
    { t: "st", id: "pl", label: "핀 왼쪽 중심", v: pL },
    { t: "st", id: "pr", label: "핀 오른쪽 중심", v: pR },
    { t: "f", id: "hs.min", label: "구멍 중심거리 최소", f: "{hr.min}-{hl.max}", desc: "오른쪽 최소 − 왼쪽 최대" },
    { t: "f", id: "hs.max", label: "구멍 중심거리 최대", f: "{hr.max}-{hl.min}", desc: "오른쪽 최대 − 왼쪽 최소" },
    { t: "f", id: "ps.min", label: "핀 중심거리 최소", f: "{pr.min}-{pl.max}" },
    { t: "f", id: "ps.max", label: "핀 중심거리 최대", f: "{pr.max}-{pl.min}" },
    ...freeTail(),
  ]);
}

const wallTail = (): Item[] => [
  { t: "f", id: "rc", label: "반경 틈새", f: "({h.min}-{p.max})/2", desc: "(최소 구멍 − 최대 핀) ÷ 2", clr: true },
  { t: "f", id: "m1", label: "첫째 위치 최대 어긋남", f: "MAX({h1.max}-{p1.min},{p1.max}-{h1.min})" },
  { t: "f", id: "g1", label: "첫째 여유", f: "{rc}-{m1}", desc: "반경 틈새 − 어긋남", key: true, clr: true },
  { t: "f", id: "m2", label: "둘째 위치 최대 어긋남", f: "MAX({h2.max}-{p2.min},{p2.max}-{h2.min})" },
  { t: "f", id: "g2", label: "둘째 여유", f: "{rc}-{m2}", desc: "반경 틈새 − 어긋남", key: true, clr: true },
  { t: "f", id: "worst", label: "최소 여유", f: "MIN({g1},{g2})", clr: true },
  { t: "judge", id: "v", label: "판정", f: verdictF("worst") },
];

export function chainWallBlock(o: Origin, h: SizeTol, p: SizeTol, hF: SizeTol, hD: SizeTol, pF: SizeTol, pD: SizeTol): FormBlock {
  return form(o, "홀/핀 Chain (한쪽 벽 기준 조립, 단위 mm)", [
    ...sizes(h, p),
    { t: "st", id: "h1", label: "벽→첫 구멍 중심", v: hF },
    { t: "st", id: "hd", label: "구멍 중심거리", v: hD },
    { t: "st", id: "p1", label: "벽→첫 핀 중심", v: pF },
    { t: "st", id: "pd", label: "핀 중심거리", v: pD },
    { t: "f", id: "h2.min", label: "둘째 구멍 위치 최소", f: "{h1.min}+{hd.min}", desc: "첫 위치 + 중심거리(공차 누적)" },
    { t: "f", id: "h2.max", label: "둘째 구멍 위치 최대", f: "{h1.max}+{hd.max}" },
    { t: "f", id: "p2.min", label: "둘째 핀 위치 최소", f: "{p1.min}+{pd.min}" },
    { t: "f", id: "p2.max", label: "둘째 핀 위치 최대", f: "{p1.max}+{pd.max}" },
    ...wallTail(),
  ]);
}

export function baseWallBlock(o: Origin, h: SizeTol, p: SizeTol, hL: SizeTol, hR: SizeTol, pL: SizeTol, pR: SizeTol): FormBlock {
  return form(o, "홀/핀 Base Line (한쪽 벽 기준 조립, 단위 mm)", [
    ...sizes(h, p),
    { t: "st", id: "h1", label: "벽→왼쪽 구멍", v: hL },
    { t: "st", id: "h2", label: "벽→오른쪽 구멍", v: hR },
    { t: "st", id: "p1", label: "벽→왼쪽 핀", v: pL },
    { t: "st", id: "p2", label: "벽→오른쪽 핀", v: pR },
    ...wallTail(),
  ]);
}

export function gdtBlock(o: Origin, n: number, h: { size: SizeTol; pos: number; mod: Modifier }, p: { size: SizeTol; pos: number; mod: Modifier }): FormBlock {
  return form(o, "홀/핀 GD&T 위치도 (2개 크기 형체·패턴, 단위 mm)", [
    { t: "in", id: "n", label: "구멍·핀 개수(쌍)", v: n, nf: "0", desc: "같은 패턴이면 개수와 관계없이 모든 쌍이 같은 조건" },
    { t: "in", id: "hm", label: "구멍 재료조건", v: h.mod, desc: "'MMC', 'LMC', 'RFS'" },
    { t: "in", id: "ht", label: "구멍 위치도 Ø", v: h.pos },
    { t: "in", id: "pm", label: "핀 재료조건", v: p.mod },
    { t: "in", id: "pt", label: "핀 위치도 Ø", v: p.pos },
    ...sizes(h.size, p.size),
    { t: "f", id: "htm", label: "구멍 최대 위치도", f: `{ht}+IF({hm}="LMC",{h.max}-{h.min},0)`, desc: "LMC면 + 크기 공차 폭" },
    { t: "f", id: "hb", label: "구멍 최악 내측 경계", f: "{h.min}-{htm}", desc: "최소 구멍 − 최대 위치도" },
    { t: "f", id: "ptm", label: "핀 최대 위치도", f: `{pt}+IF({pm}="LMC",{p.max}-{p.min},0)` },
    { t: "f", id: "pb", label: "핀 최악 외측 경계", f: "{p.max}+{ptm}", desc: "최대 핀 + 최대 위치도" },
    { t: "f", id: "one", label: "편측 여유(지름)", f: "{hb}-{pb}", desc: "구멍 경계 − 핀 경계", key: true, clr: true },
    { t: "f", id: "both", label: "양측 여유(반경)", f: "{one}/2", key: true, clr: true },
    { t: "judge", id: "v", label: "판정", f: verdictF("one") },
  ]);
}

/* ---------------- 누적공차 ---------------- */

/**
 * 누적공차 표. 노란 칸(부품·치수·공차)에 입력하면 합계·WC·RSS·RSS×1.5 가 수식으로 계산된다.
 * rows 를 주면 그 값으로 채운다(검증·샘플용).
 */
export function stackBlock(o: Origin, n: number, digits = 3, rows: { name?: string; plus?: number; minus?: number; tol?: number }[] = []): FormBlock {
  if (!(n >= 1 && n <= 200)) throw new Error("행 수는 1~200으로 입력하세요.");
  const MM = mmFormat(digits), W7 = 7;
  const A = (r: number, c: number) => colName(o.col + c) + (o.row + r + 1);
  const cells: (BCell | null)[][] = [
    [{ v: "누적공차 (단위 mm)", k: "title" }, null, null, null, null, null, null],
    ["번호", "부품", "치수(+)", "치수(−)", "공차(±)", "공차²", "설명"].map((v) => ({ v, k: "head" as Kind })),
  ];
  for (let i = 0; i < n; i++) {
    const r = 2 + i, x = rows[i] ?? {};
    cells.push([
      { v: i + 1, k: "label" },
      { v: x.name ?? "", k: "input" },
      { v: x.plus ?? "", k: "input", nf: MM },
      { v: x.minus ?? "", k: "input", nf: MM },
      { v: x.tol ?? "", k: "input", nf: MM },
      { v: `=IF(${A(r, 4)}="","",${A(r, 4)}^2)`, k: "calc", nf: "0.000000" },
      { v: "", k: "input" },
    ]);
  }
  const s = 2 + n; // 합계 행
  const sum = (c: number) => `=SUM(${A(2, c)}:${A(s - 1, c)})`;
  cells.push([{ v: "합계", k: "label" }, { v: "", k: "calc" }, { v: sum(2), k: "calc", nf: MM }, { v: sum(3), k: "calc", nf: MM }, { v: sum(4), k: "calc", nf: MM }, { v: sum(5), k: "calc", nf: "0.000000" }, { v: "", k: "calc" }]);
  cells.push([null]);
  cells.push(["방법", "기준 치수", "± 공차", "최대", "최소", "전체 폭", "식"].map((v) => ({ v, k: "head" as Kind })));
  const refs: Record<string, [number, number]> = {};
  const line = (r: number, name: string, tol: string, desc: string, id: string) => {
    refs[id] = [r, 2];
    refs[`${id}.nom`] = [r, 1];
    refs[`${id}.max`] = [r, 3];
    refs[`${id}.min`] = [r, 4];
    cells.push([
      { v: name, k: "label" },
      { v: `=${A(s, 2)}-${A(s, 3)}`, k: "calc", nf: MM },
      { v: "=" + tol, k: "key", nf: MM },
      { v: `=${A(r, 1)}+${A(r, 2)}`, k: "key", nf: MM },
      { v: `=${A(r, 1)}-${A(r, 2)}`, k: "key", nf: MM },
      { v: `=2*${A(r, 2)}`, k: "calc", nf: MM },
      { v: desc, k: "desc" },
    ]);
  };
  const r0 = s + 3;
  line(r0, "Worst Case", A(s, 4), "±Σt", "wc");
  line(r0 + 1, "RSS", `SQRT(${A(s, 5)})`, "±√Σt²", "rss");
  line(r0 + 2, "RSS × 1.5", `1.5*SQRT(${A(s, 5)})`, "±1.5·√Σt²", "rss15");
  return { cells, merges: [[0, 0, 1, W7]], refs };
}
