import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, copyFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { batchBlock, batchTemplate, colName, fitBlock, JUDGE_COLORS, manualBlock, styleRuns, STYLE, type Block, type Origin } from "../src/core/sheetBlock";
import { manualFit } from "../src/core/material";
import { fit, tolerance, FIT_NAME } from "../src/core/iso286";

const A = (o: Origin, r: number, c: number) => colName(o.col + c) + (o.row + r + 1);

describe("시트 블록 구조", () => {
  it("열 이름", () => {
    expect([0, 25, 26, 27, 701, 702].map(colName)).toEqual(["A", "Z", "AA", "AB", "ZZ", "AAA"]);
  });
  it("수동 블록: 원점 기준 A1 수식", () => {
    const b = manualBlock({ row: 1, col: 1 });
    expect(b.cells[2][4]).toMatchObject({ v: "=C4+D4", k: "calc" });
    expect(b.cells[4][4]).toMatchObject({ v: "=F4-G5", k: "key" }); // 최소 틈새 = 구멍 최소 − 축 최대
    expect(b.cells[4][5]).toMatchObject({ v: "=G4-F5", k: "key" });
    expect(b.cells[2][1]!.k).toBe("input");
  });
  it("끼워맞춤 블록: 편차는 mm 값(조회), 나머지는 수식", () => {
    const b = fitBlock({ row: 0, col: 0 }, 25, "H7", "g6");
    expect(b.cells[2].slice(1, 4).map((c) => c!.v)).toEqual([25, 0, 0.021]);
    expect(b.cells[3].slice(1, 4).map((c) => c!.v)).toEqual([25, -0.02, -0.007]);
    expect(b.cells[2][1]!.k).toBe("lookup");
    expect(String(b.cells[6][1]!.v)).toMatch(/^=IF\(/);
  });
  it("일괄: 머리행·빈 행·오류 행, 입력 열은 건드리지 않음", () => {
    const { block, errors } = batchBlock({ row: 0, col: 0 }, [["치수", "구멍", "축"], [25, "H7", "g6"], [null, null, null], [25, "H7", "Q6"]]);
    expect(errors).toBe(1);
    expect(block.cells.every((r) => r.slice(0, 3).every((c) => c === null))).toBe(true);
    expect(block.cells[0][3]).toMatchObject({ v: "구멍 아래", k: "head" });
    expect(block.cells[1][7]).toMatchObject({ v: "=A2+D2" });
    expect(block.cells[2].every((c) => c === null)).toBe(true);
    expect(String(block.cells[3][3]!.v)).toMatch(/^오류/);
  });
  it("서식 구간 묶기", () => {
    const runs = styleRuns(manualBlock({ row: 0, col: 0 }));
    expect(runs.find((r) => r.col === 1 && r.row === 2)).toMatchObject({ kind: "input", rows: 2 });
    for (const r of runs) expect(STYLE[r.kind]).toBeDefined();
  });
});

/* ---------- LibreOffice 재계산으로 수식 결과를 계산 엔진·점검 값과 대조 ---------- */
const has = (cmd: string, args: string[]) => {
  try {
    execFileSync(cmd, args, { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
};
const LO = has("soffice", ["--version"]) && has("python3", ["-I", "-c", "import openpyxl"]);

interface Sheet { name: string; widths?: number[]; blocks: (Block & { origin: Origin })[] }

/** 블록들을 xlsx로 쓰고 LibreOffice로 재계산한 값 */
export function recalc(sheets: Sheet[], keepAs?: string): Record<string, Record<string, string | number>> {
  const dir = mkdtempSync(join(tmpdir(), "kjblk-"));
  const script = new URL("../scripts/blocks_xlsx.py", import.meta.url).pathname;
  writeFileSync(join(dir, "b.json"), JSON.stringify({ style: STYLE, judge: JUDGE_COLORS, sheets }));
  execFileSync("python3", ["-I", script, "write", join(dir, "b.json"), join(dir, "in.xlsx")]);
  if (keepAs) copyFileSync(join(dir, "in.xlsx"), keepAs);
  mkdirSync(join(dir, "out"));
  execFileSync("soffice", ["--headless", `-env:UserInstallation=file://${dir}/lo`, "--convert-to", "xlsx", "--outdir", join(dir, "out"), join(dir, "in.xlsx")], { stdio: "ignore" });
  execFileSync("python3", ["-I", script, "read", join(dir, "out", "in.xlsx"), join(dir, "v.json")]);
  return JSON.parse(readFileSync(join(dir, "v.json"), "utf8"));
}

/** 사용자가 시트에 직접 입력한 값(일괄 계산 입력) */
const raw = (origin: Origin, rows: (string | number)[][]): Block & { origin: Origin } => ({
  origin,
  merges: [],
  cells: rows.map((r) => r.map((v) => ({ v, k: "input" as const }))),
});

const close = (a: unknown, b: number) => expect(Number(a)).toBeCloseTo(b, 6);

describe.skipIf(!LO)("LibreOffice 재계산 대조", () => {
  // 공차 계산.xlsx(사용자 수기 계산) 3건 + 기본값
  const manual = [
    { hole: { size: 8.4, lower: 0, upper: 0.5 }, shaft: { size: 8, lower: -0.2, upper: 0 } },
    { hole: { size: 6.8, lower: -0.1, upper: 0.1 }, shaft: { size: 7, lower: -0.1, upper: 0.1 } },
    { hole: { size: 42.3, lower: -0.3, upper: 0.1 }, shaft: { size: 41.7, lower: -0.2, upper: 0.3 } },
    { hole: { size: 25, lower: 0, upper: 0.021 }, shaft: { size: 25, lower: -0.02, upper: -0.007 } },
  ];
  const fits: [number, string, string][] = [[25, "H7", "g6"], [40, "H7", "p6"], [20, "K7", "h6"], [40, "H7", "u6"], [10, "H7", "js6"], [100, "H8", "f7"]];
  const mo = (i: number): Origin => ({ row: i * 10 + 1, col: 1 + (i % 2) * 3 });
  const batchIn = [["치수", "구멍", "축"], ...fits.map(([s, h, sh]) => [s, h, sh]), [25, "H7", "Q6"]];
  const tolIn = [["치수", "기호"], [20, "K7"], [40, "U6"], [25, "g6"]];
  const bo: Origin = { row: 2, col: 0 }, to: Origin = { row: 2, col: 0 };
  const v = LO
    ? recalc(
        [
          { name: "수동", blocks: manual.map((m, i) => ({ ...manualBlock(mo(i), m), origin: mo(i) })) },
          { name: "끼워맞춤", blocks: fits.map(([s, h, sh], i) => ({ ...fitBlock(mo(i), s, h, sh), origin: mo(i) })) },
          { name: "일괄", blocks: [raw(bo, batchIn), { ...batchBlock(bo, batchIn).block, origin: bo }] },
          { name: "공차역", blocks: [raw(to, tolIn), { ...batchBlock(to, tolIn).block, origin: to }] },
        ],
        process.env.KJ_SAMPLE_XLSX,
      )
    : {};

  it("수동: 최소·최대·틈새·판정이 계산 엔진과 같다", () => {
    manual.forEach((m, i) => {
      const o = mo(i), s = v["수동"];
      const e = manualFit({ nominal: m.hole.size, upper: m.hole.upper, lower: m.hole.lower }, { nominal: m.shaft.size, upper: m.shaft.upper, lower: m.shaft.lower });
      close(s[A(o, 2, 4)], e.hole.min);
      close(s[A(o, 2, 5)], e.hole.max);
      close(s[A(o, 3, 4)], e.shaft.min);
      close(s[A(o, 3, 5)], e.shaft.max);
      close(s[A(o, 4, 4)], e.minClearance);
      close(s[A(o, 4, 5)], e.maxClearance);
      close(s[A(o, 5, 4)], e.minClearance / 2);
      expect(s[A(o, 6, 1)]).toBe(FIT_NAME[e.type]);
    });
    // 사용자 수기 계산과 같은 값(8.4 +0.5/0, 8 0/−0.2 → 틈새 0.4~1.1, 편측 0.2~0.55)
    close(v["수동"][A(mo(0), 4, 4)], 0.4);
    close(v["수동"][A(mo(0), 4, 5)], 1.1);
    close(v["수동"][A(mo(0), 5, 5)], 0.55);
  });

  it("끼워맞춤: 틈새·판정이 ISO 286 엔진과 같다", () => {
    fits.forEach(([size, h, sh], i) => {
      const o = mo(i), s = v["끼워맞춤"], f = fit(size, `${h}/${sh}`);
      close(s[A(o, 4, 4)], f.minClearance / 1000);
      close(s[A(o, 4, 5)], f.maxClearance / 1000);
      close(s[A(o, 2, 4)], size + f.hole.lower / 1000);
      close(s[A(o, 3, 5)], size + f.shaft.upper / 1000);
      expect(s[A(o, 6, 1)]).toBe(FIT_NAME[f.type]);
    });
    close(v["끼워맞춤"][A(mo(0), 4, 4)], 0.007); // H7/g6 Ø25: 틈새 7~41 µm
    close(v["끼워맞춤"][A(mo(0), 4, 5)], 0.041);
  });

  it("일괄(3열): 행마다 엔진과 같다, 오류 행은 메시지", () => {
    const s = v["일괄"];
    fits.forEach(([size, h, sh], i) => {
      const r = i + 1, f = fit(size, `${h}/${sh}`);
      close(s[A(bo, r, 3 + 8)], f.minClearance / 1000);
      close(s[A(bo, r, 3 + 9)], f.maxClearance / 1000);
      close(s[A(bo, r, 3 + 7)], size + f.shaft.upper / 1000);
      expect(s[A(bo, r, 3 + 10)]).toBe(FIT_NAME[f.type]);
    });
    expect(String(s[A(bo, fits.length + 1, 3)])).toMatch(/^오류/);
  });

  it("일괄(2열): KS B ISO 286-1 4.3.2.5 보기 20 K7 = +6/−15, 40 U6 = −55/−71", () => {
    const s = v["공차역"];
    close(s[A(to, 1, 4)], 20 - 0.015);
    close(s[A(to, 1, 5)], 20.006);
    close(s[A(to, 2, 4)], 40 - 0.071);
    close(s[A(to, 2, 5)], 40 - 0.055);
    const g6 = tolerance(25, "g6");
    close(s[A(to, 3, 5)], 25 + g6.upper / 1000);
  });
});

it("일괄 입력 양식", () => {
  expect(batchTemplate().cells[1].map((c) => c!.v)).toEqual([25, "H7", "g6"]);
});
