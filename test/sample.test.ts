/**
 * 사용자 확인용 샘플 xlsx(애드인과 같은 서식·수식). 평소에는 건너뛴다.
 *   KJ_SAMPLE_DIR=/경로 npx vitest run test/sample.test.ts
 */
import { it } from "vitest";
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { batchBlock, fitBlock, JUDGE_COLORS, manualBlock, STYLE, type Origin } from "../src/core/sheetBlock";

const dir = process.env.KJ_SAMPLE_DIR;

it.skipIf(!dir)("샘플 xlsx 만들기", () => {
  const o = (row: number, col = 1): Origin => ({ row, col });
  const widths = [2, 16, 11, 13, 13, 11, 11, 11, 11, 11, 11, 11, 11, 11, 16];
  const batchIn: (string | number)[][] = [["치수(mm)", "구멍", "축"], [25, "H7", "g6"], [40, "H7", "p6"], [10, "H7", "js6"], [100, "H8", "f7"], [20, "K7", "h6"]];
  const inputs = { merges: [], cells: batchIn.map((r, i) => r.map((v) => ({ v, k: i ? ("input" as const) : ("head" as const) }))) };
  const sheets = [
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
  const json = join(dir!, "blocks.json");
  writeFileSync(json, JSON.stringify({ style: STYLE, judge: JUDGE_COLORS, sheets }));
  execFileSync("python3", ["-I", new URL("../scripts/blocks_xlsx.py", import.meta.url).pathname, "write", json, join(dir!, "KJ-Fit_시트블록_샘플.xlsx")]);
});
