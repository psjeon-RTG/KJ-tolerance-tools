/**
 * 계산 도구 시트 블록: LibreOffice로 재계산한 수식 결과를 계산 엔진·DCS 값과 대조.
 * 경우는 각 엔진 테스트(convert·material·fastener·holepin·stack)와 같다.
 */
import { describe, expect, it } from "vitest";
import { colName, type Origin } from "../src/core/sheetBlock";
import * as T from "../src/core/toolBlocks";
import { angleToLinear, fromLimits, linearToAngle, squareToCircle, toDms, toSymmetric } from "../src/core/convert";
import { evaluatePosition, material, sym } from "../src/core/material";
import { fixed, floating, type FixedMode } from "../src/core/fastener";
import { baseFree, baseWall, chainFree, chainWall, gdtAssembly } from "../src/core/holepin";
import { computeStack } from "../src/core/stack";
import { LO, recalc } from "./lo";

type Case = { name: string; block: (o: Origin) => T.FormBlock; expect: Record<string, number | string | null> };

const H = sym(10, 0.2), P = sym(9, 0.2), d = (n: number) => sym(n, 0.2);
const pl = sym(20, 0.2), dp = sym(10, 0.2);
const m = (f: "hole" | "pin", s: ReturnType<typeof sym>, g: number, mod: "MMC" | "LMC" | "RFS", a: number) => material(f, s, g, mod, a);

const cases: Case[] = [];
const add = (name: string, block: Case["block"], exp: Case["expect"]) => cases.push({ name, block, expect: exp });

// 공차 변환
for (const [n, u, l] of [[10, 0.2, -0.1], [10, 0, -0.1]] as const) {
  const r = toSymmetric(n, u, l);
  add(`편측→양측 ${n} ${u}/${l}`, (o) => T.symBlock(o, { nominal: n, upper: u, lower: l }), { mean: r.mean, tol: r.tol });
}
{
  const r = fromLimits(20, 19.8);
  add("한계→양측", (o) => T.limitsBlock(o, 20, 19.8), { mean: r.mean, tol: r.tol, w: 0.2 });
}
for (const [x, y] of [[1, 1], [0.3, 0.4]]) {
  const r = squareToCircle(x, y);
  add(`사각→원 ${x}/${y}`, (o) => T.squareBlock(o, x, y), { in: r.inscribed, out: r.circumscribed });
}
add("각도 100·1°", (o) => T.angleBlock(o, 100, "adjacent", 1, 1.745506), { d: angleToLinear(100, 1), a0: linearToAngle(100, 1.745506), dms: toDms(linearToAngle(100, 1.745506)) });
add("각도 1.5°", (o) => T.angleBlock(o, 100, "adjacent", 1.5, angleToLinear(100, 1.5)), { dms: "1° 30′ 0″" });
add("각도 빗변 30°", (o) => T.angleBlock(o, 100, "hypotenuse", 30, 50), { d: 50, a0: linearToAngle(100, 50, "hypotenuse"), dms: "30° 0′ 0″" });

// 재료조건
for (const [f, s, g, mod, a] of [["hole", sym(10, 0.2), 0.1, "MMC", 10.1], ["pin", sym(9, 0.2), 0.1, "MMC", 9], ["hole", sym(10, 0.2), 0.1, "LMC", 9.9], ["hole", sym(10, 0.2), 0.1, "RFS", 10.1], ["hole", sym(10, 0.2), 0.1, "MMC", 10.3]] as const) {
  const r = m(f, s, g, mod, a);
  add(`재료조건 ${f} ${mod} ${a}`, (o) => T.materialBlock(o, f, s, g, mod, a), {
    mmc: r.mmc, lmc: r.lmc, bonus: r.bonus, allow: r.allowed, tm: r.tolAtMmc, tl: r.tolAtLmc, inner: r.inner, outer: r.outer,
    vc: r.vc ?? "—", rc: r.rc ?? "—", ok: r.sizeOk ? "합격" : "불합격",
  });
}
for (const [mod, a, mx, my] of [["MMC", 10.1, 0.03, 0.04], ["RFS", 10.1, 0.06, 0.08], ["MMC", 10.25, 0, 0]] as const) {
  const r = evaluatePosition("hole", sym(10, 0.2), 0.1, mod, a, { x: 0, y: 0 }, { x: mx, y: my });
  add(`위치도 ${mod} ${a} ${mx}/${my}`, (o) => T.positionBlock(o, "hole", sym(10, 0.2), 0.1, mod, a, { x: 0, y: 0 }, { x: mx, y: my }), {
    meas: r.measured, allow: r.allowed, pass: r.pass ? "합격" : "불합격",
  });
}

// 체결
add("Floating 6.5/6.3, F 6", (o) => T.floatingBlock(o, 6, sym(6.5, 0.1), sym(6.3, 0.1)), { t1: floating(sym(6.5, 0.1), 6).T, t2: floating(sym(6.3, 0.1), 6).T, ok: "조립 가능" });
const fixedCases: [string, ReturnType<typeof sym>, ReturnType<typeof sym>, number, FixedMode][] = [
  ["기본", sym(10, 0.2), sym(9, 0.2), 0.3, { kind: "basic" }],
  ["Ⓟ", sym(6.5, 0.1), sym(6, 0), 0.2, { kind: "projected", plate: pl }],
  ["Ⓟ 미사용", sym(6.5, 0.1), sym(6, 0), 0.2, { kind: "noProjection", plate: pl, depth: dp }],
  ["직각도", sym(6.5, 0.1), sym(6, 0), 0.2, { kind: "perpendicularity", plate: pl, depth: dp, T3: 0.02 }],
  ["T1 과다", sym(10, 0.2), sym(9, 0.2), 0.7, { kind: "basic" }],
];
for (const [n, h, f, t1, mode] of fixedCases) {
  const r = fixed(h, f, t1, mode);
  add(`Fixed ${n}`, (o) => T.fixedBlock(o, h, f, t1, mode), { H: r.H, F: r.F, tot: r.total, T2: r.T2, ok: r.T2 > 0 && !r.warnings.length ? "조립 가능" : "조립 불가" });
}
add("Fixed Ⓟ 표기", (o) => T.fixedBlock(o, sym(6.5, 0.1), sym(6, 0), 0.2, { kind: "projected", plate: pl }), { fcf: "⌖Ø0.2Ⓟ20.2Ⓜ" });

// 홀/핀 (DCS: Chain +0.2/+0.1, Base −0.2/−0.1, Chain 벽 −0.1/−0.5, Base 벽 −0.1/−0.1, 2FOS −1/−0.5, Pattern 0)
{
  const r = chainFree(H, P, d(50), d(50));
  add("Chain 자유", (o) => T.chainFreeBlock(o, H, P, d(50), d(50)), { c: r.c, mis: r.mismatch, one: 0.2, both: 0.1, v: "여유" });
  const b = baseFree(H, P, d(25), d(75), d(25), d(75));
  add("Base 자유", (o) => T.baseFreeBlock(o, H, P, d(25), d(75), d(25), d(75)), { "hs.min": 49.6, "hs.max": 50.4, one: b.oneSide, both: -0.1, v: "간섭" });
  const w = chainWall(H, P, d(25), d(50), d(25), d(50));
  add("Chain 벽", (o) => T.chainWallBlock(o, H, P, d(25), d(50), d(25), d(50)), { g1: w.pairs[0].margin, g2: -0.5, worst: w.worst });
  const bw = baseWall(H, P, d(25), d(75), d(25), d(75));
  add("Base 벽", (o) => T.baseWallBlock(o, H, P, d(25), d(75), d(25), d(75)), { g1: bw.pairs[0].margin, g2: bw.pairs[1].margin, worst: -0.1 });
  for (const [hs, mod, one] of [[sym(9, 0.2), "RFS", -1], [H, "RFS", 0], [H, "MMC", 0], [H, "LMC", -0.8]] as const) {
    const g = gdtAssembly({ size: hs, pos: 0.3, mod }, { size: P, pos: 0.3, mod });
    expect(g.oneSide).toBeCloseTo(one);
    add(`GD&T ${hs.nominal} ${mod}`, (o) => T.gdtBlock(o, 2, { size: hs, pos: 0.3, mod }, { size: P, pos: 0.3, mod }), { hb: g.holeBoundary, pb: g.pinBoundary, one: g.oneSide, both: g.bothSides, v: one === 0 ? "경계 접촉" : "간섭" });
  }
}

// 누적공차
{
  const rows = [{ name: "A", plus: 50, tol: 0.1 }, { name: "B", minus: 20, tol: 0.05 }, { name: "C", minus: 29, tol: 0.05 }];
  const r = computeStack(rows.map((x) => ({ dir: x.plus ? 1 : -1, nominal: x.plus ?? x.minus!, tol: x.tol })));
  add("누적공차", (o) => T.stackBlock(o, 5, 3, rows), { wc: r.lines[0].tol, "wc.nom": 1, "wc.max": 1.2, rss: r.lines[1].tol, rss15: r.lines[2].tol, "rss15.min": r.lines[2].min });
}

describe("도구 블록 구조", () => {
  it("모든 블록이 만들어지고 수식 참조가 블록 안을 가리킨다", () => {
    for (const c of cases) {
      const b = c.block({ row: 0, col: 0 });
      const rows = b.cells.length;
      for (const row of b.cells)
        for (const cell of row)
          if (cell && typeof cell.v === "string" && cell.v.startsWith("="))
            for (const ref of cell.v.matchAll(/\b([A-Z]{1,2})(\d+)\b/g)) expect(Number(ref[2])).toBeLessThanOrEqual(rows);
      for (const k of Object.keys(c.expect)) expect(b.refs[k], `${c.name}: ${k}`).toBeDefined();
    }
  });
});

describe.skipIf(!LO)("도구 블록 LibreOffice 재계산 대조", () => {
  const origin = (i: number): Origin => ({ row: 1 + i * 40, col: 1 });
  const v = LO ? recalc([{ name: "도구", blocks: cases.map((c, i) => ({ ...c.block(origin(i)), origin: origin(i) })) }], process.env.KJ_TOOL_XLSX)["도구"] : {};
  for (const [i, c] of cases.entries())
    it(c.name, () => {
      const o = origin(i), b = c.block(o);
      for (const [k, want] of Object.entries(c.expect)) {
        const [r, col] = b.refs[k];
        const got = v[colName(o.col + col) + (o.row + r + 1)];
        if (typeof want === "number") expect(Number(got), `${c.name}: ${k}`).toBeCloseTo(want, 6);
        else expect(got, `${c.name}: ${k}`).toBe(want);
      }
    });
});
