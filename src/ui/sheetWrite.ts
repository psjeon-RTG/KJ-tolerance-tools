/** 시트 블록(src/core/sheetBlock)을 엑셀에 쓴다: 수식·값, 병합, 색·글꼴·테두리, 숫자 서식 */
import { colName, JUDGE_COLORS, judgeRule, STYLE, styleRuns, type Block, type Origin } from "../core/sheetBlock";

const EDGES = ["EdgeTop", "EdgeBottom", "EdgeLeft", "EdgeRight", "InsideHorizontal"] as const;

/**
 * make(origin) 이 만든 블록을 선택한 셀(또는 선택 영역의 왼쪽 위)부터 쓴다.
 * 블록에서 모든 행이 비어 있는(null) 왼쪽 열은 건드리지 않는다(일괄 계산의 입력 열).
 * next: "below" 면 쓴 뒤 블록 아래 두 번째 행을 선택해 다음 블록을 바로 이어 만들 수 있게 한다.
 */
export async function writeBlock(
  make: (o: Origin, sel: { values: unknown[][] }) => Block,
  opt: { readSelection?: boolean; next?: "below" | "stay" } = {},
): Promise<{ rows: number; block: Block }> {
  let out!: { rows: number; block: Block };
  await Excel.run(async (ctx) => {
    const sheet = ctx.workbook.worksheets.getActiveWorksheet();
    const sel = ctx.workbook.getSelectedRange();
    sel.load(["rowIndex", "columnIndex", "rowCount"]);
    await ctx.sync();
    // 열 전체 선택 등으로 값이 너무 많으면 읽기 전에 막는다
    if (opt.readSelection && sel.rowCount > 5000) throw new Error("한 번에 5,000행까지 계산합니다.");
    if (opt.readSelection) {
      sel.load("values");
      await ctx.sync();
    }
    const o: Origin = { row: sel.rowIndex, col: sel.columnIndex };
    const block = make(o, { values: opt.readSelection ? sel.values : [] });
    const nRows = block.cells.length;
    const width = Math.max(...block.cells.map((r) => r.length));
    let c0 = 0;
    while (c0 < width && block.cells.every((r) => !r[c0])) c0++;
    const nCols = width - c0;
    const rect = sheet.getRangeByIndexes(o.row, o.col + c0, nRows, nCols);
    // 같은 자리에 다시 만들 때: 예전 병합·조건부 서식이 남아 있으면 쓰기가 실패하거나 색이 겹친다
    rect.unmerge();
    rect.conditionalFormats.clearAll();
    rect.formulas = block.cells.map((r) => Array.from({ length: nCols }, (_, j) => r[c0 + j]?.v ?? ""));
    rect.format.font.name = "맑은 고딕";
    rect.format.font.size = 10;
    rect.format.verticalAlignment = "Center";
    const border = (g: Excel.Range, inside: boolean) => {
      for (const e of EDGES) {
        if (e === "InsideHorizontal" && !inside) continue;
        const b = g.format.borders.getItem(e);
        b.style = "Continuous";
        b.color = "#A6A6A6";
      }
    };
    for (const run of styleRuns(block)) {
      const s = STYLE[run.kind];
      const g = sheet.getRangeByIndexes(o.row + run.row, o.col + run.col, run.rows, 1);
      if (s.fill) g.format.fill.color = s.fill;
      else g.format.fill.clear();
      g.format.font.color = s.font ?? "#000000";
      g.format.font.bold = !!s.bold;
      g.format.font.italic = !!s.italic;
      if (s.align) g.format.horizontalAlignment = s.align === "left" ? "Left" : s.align === "right" ? "Right" : "Center";
      if (s.wrap) g.format.wrapText = true;
      if (run.nf) g.numberFormat = Array.from({ length: run.rows }, () => [run.nf!]);
      if (run.kind !== "title" && run.kind !== "note") border(g, run.rows > 1);
    }
    for (const [r, c, nr, nc] of block.merges) {
      const m = sheet.getRangeByIndexes(o.row + r, o.col + c, nr, nc);
      m.merge(false);
      const k = block.cells[r][c]?.k;
      if (k !== "title" && k !== "note") border(m, false);
    }
    // 판정: 글자에 따라 색(조건부 서식이라 값이 바뀌면 색도 따라 바뀜)
    for (const [r, c, nr, nc] of block.judges ?? []) {
      const g = sheet.getRangeByIndexes(o.row + r, o.col + c, nr, nc);
      g.conditionalFormats.clearAll();
      const tl = colName(o.col + c) + (o.row + r + 1);
      for (const j of JUDGE_COLORS) {
        const cf = g.conditionalFormats.add(Excel.ConditionalFormatType.custom);
        cf.custom.rule.formula = "=" + judgeRule(tl, j.texts);
        cf.custom.format.fill.color = j.fill;
        cf.custom.format.font.color = j.font;
      }
    }
    rect.format.autofitColumns();
    for (const [r, h] of Object.entries(block.rowHeights ?? {})) sheet.getRangeByIndexes(o.row + Number(r), o.col, 1, 1).format.rowHeight = h;
    if (opt.next === "below") sheet.getRangeByIndexes(o.row + nRows + 1, o.col, 1, 1).select();
    await ctx.sync();
    out = { rows: nRows, block };
  });
  return out;
}
