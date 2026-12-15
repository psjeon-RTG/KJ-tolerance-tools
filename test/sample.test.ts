/**
 * 사용자 확인용 샘플 xlsx(애드인과 같은 서식·수식). 평소에는 건너뛴다.
 *   KJ_SAMPLE_DIR=/경로 npx vitest run test/sample.test.ts
 */
import { it } from "vitest";
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { batchBlock, fitBlock, JUDGE_COLORS, manualBlock, STYLE, type Block, type Origin } from "../src/core/sheetBlock";
import * as T from "../src/core/toolBlocks";
import { sym } from "../src/core/material";

const dir = process.env.KJ_SAMPLE_DIR;

it.skipIf(!dir)("샘플 xlsx 만들기", () => {
  const o = (row: number, col = 1): Origin => ({ row, col });
  const widths = [2, 21, 11, 13, 13, 11, 11, 11, 11, 11, 11, 11, 11, 11, 16];
  const batchIn: (string | number)[][] = [["치수(mm)", "구멍", "축"], [25, "H7", "g6"], [40, "H7", "p6"], [10, "H7", "js6"], [100, "H8", "f7"], [20, "K7", "h6"]];
  const inputs = { merges: [], cells: batchIn.map((r, i) => r.map((v) => ({ v, k: i ? ("input" as const) : ("head" as const) }))) };
  const sheets: { name: string; widths: number[]; blocks: (Block & { origin: Origin })[] }[] = [
    {
      name: "수동 끼워맞춤",
      widths,
      blocks: [
        { ...manualBlock(o(1), { hole: { size: 8.4, lower: 0, upper: 0.5 }, shaft: { size: 8, lower: -0.2, upper: 0 } }), origin: o(1) },
        { ...manualBlock(o(10), { hole: { size: 6.8, lower: -0.1, upper: 0.1 }, shaft: { size: 7, lower: -0.1, upper: 0.1 } }), origin: o(10) },
      ],
    },
    {
      name: "끼워맞춤",
      widths,
      blocks: [
        { ...fitBlock(o(1), 25, "H7", "g6"), origin: o(1) },
        { ...fitBlock(o(10), 40, "H7", "p6"), origin: o(10) },
      ],
    },
    {
      name: "일괄 계산",
      widths,
      blocks: [
        { ...inputs, origin: o(1) },
        { ...batchBlock(o(1), batchIn).block, origin: o(1) },
      ],
    },
  ];
  // 블록을 위에서부터 한 줄씩 띄워 쌓는다
  const stackUp = (makers: ((o: Origin) => Block)[]) => {
    let row = 1;
    return makers.map((mk) => {
      const b = mk(o(row));
      const out = { ...b, origin: o(row) };
      row += b.cells.length + 1;
      return out;
    });
  };
  const H = sym(10, 0.2), P = sym(9, 0.2), d = (n: number) => sym(n, 0.2);
  sheets.push(
    { name: "공차 변환", widths, blocks: stackUp([(x) => T.symBlock(x, { nominal: 10, upper: 0.2, lower: -0.1 }), (x) => T.limitsBlock(x, 20, 19.8), (x) => T.squareBlock(x, 1, 1), (x) => T.angleBlock(x, 100, "adjacent", 1, 1.745506)]) },
    { name: "재료조건·위치도", widths, blocks: stackUp([(x) => T.materialBlock(x, "hole", H, 0.1, "MMC", 10.1), (x) => T.positionBlock(x, "hole", H, 0.1, "MMC", 10.1, { x: 0, y: 0 }, { x: 0.03, y: 0.04 })]) },
    { name: "체결", widths, blocks: stackUp([(x) => T.floatingBlock(x, 6, sym(6.5, 0.1), sym(6.3, 0.1)), (x) => T.fixedBlock(x, sym(6.5, 0.1), sym(6, 0), 0.2, { kind: "perpendicularity", plate: sym(20, 0.2), depth: sym(10, 0.2), T3: 0.02 })]) },
    { name: "누적공차", widths, blocks: stackUp([(x) => T.stackBlock(x, 5, 3, [{ name: "하우징", plus: 50, tol: 0.1 }, { name: "부싱", minus: 20, tol: 0.05 }, { name: "기어", minus: 29, tol: 0.05 }])]) },
    { name: "홀핀 간섭", widths, blocks: stackUp([(x) => T.chainFreeBlock(x, H, P, d(50), d(50)), (x) => T.chainWallBlock(x, H, P, d(25), d(50), d(25), d(50)), (x) => T.gdtBlock(x, 2, { size: H, pos: 0.3, mod: "RFS" }, { size: P, pos: 0.3, mod: "RFS" })]) },
  );
  const json = join(dir!, "blocks.json");
  writeFileSync(json, JSON.stringify({ style: STYLE, judge: JUDGE_COLORS, sheets }));
  execFileSync("python3", ["-I", new URL("../scripts/blocks_xlsx.py", import.meta.url).pathname, "write", json, join(dir!, "KJ-Fit_시트블록_샘플.xlsx")]);
});
