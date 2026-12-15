"""시트 블록(JSON) → xlsx, 또는 xlsx → 셀 값(JSON).

  python3 scripts/blocks_xlsx.py write blocks.json out.xlsx
  python3 scripts/blocks_xlsx.py read  recalculated.xlsx values.json

blocks.json: {"style": STYLE, "sheets": [{"name", "widths"?, "blocks": [{"origin": {row, col}, "cells", "merges"}]}]}
애드인(src/ui/sheetWrite.ts)과 같은 서식을 openpyxl 로 재현한다(샘플·검증용).
"""
import json
import sys

import openpyxl
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.formatting.rule import FormulaRule
from openpyxl.utils import get_column_letter

THIN = Side(style="thin", color="A6A6A6")
BOX = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)


def write(src, dst):
    spec = json.load(open(src, encoding="utf-8"))
    style = spec["style"]
    wb = openpyxl.Workbook()
    wb.remove(wb.active)
    for sh in spec["sheets"]:
        ws = wb.create_sheet(sh["name"])
        for b in sh["blocks"]:
            r0, c0 = b["origin"]["row"], b["origin"]["col"]
            for r, row in enumerate(b["cells"]):
                for c, cell in enumerate(row):
                    if cell is None:
                        continue
                    x = ws.cell(row=r0 + r + 1, column=c0 + c + 1, value=cell["v"])
                    s = style[cell["k"]]
                    if s.get("fill"):
                        x.fill = PatternFill("solid", fgColor=s["fill"].lstrip("#"))
                    x.font = Font(name="맑은 고딕", size=10, bold=s.get("bold", False), italic=s.get("italic", False),
                                  color=s.get("font", "#000000").lstrip("#"))
                    x.alignment = Alignment(horizontal=s.get("align"), wrap_text=s.get("wrap", False),
                                            vertical="center")
                    if cell.get("nf"):
                        x.number_format = cell["nf"]
                    if cell["k"] not in ("title", "note"):
                        x.border = BOX
            # 병합 영역 전체 테두리
            for (r, c, nr, nc) in b["merges"]:
                if b["cells"][r][c]["k"] in ("title", "note"):
                    continue
                for rr in range(nr):
                    for cc in range(nc):
                        ws.cell(row=r0 + r + rr + 1, column=c0 + c + cc + 1).border = BOX
            for r, h in b.get("rowHeights", {}).items():
                ws.row_dimensions[r0 + int(r) + 1].height = h
            for (r, c, nr, nc) in b.get("judges", []):
                tl = f"{get_column_letter(c0 + c + 1)}{r0 + r + 1}"
                rng = f"{tl}:{get_column_letter(c0 + c + nc)}{r0 + r + nr}"
                for j in spec["judge"]:
                    rule = "OR(" + ",".join(f'{tl}="{t}"' for t in j["texts"]) + ")"
                    ws.conditional_formatting.add(rng, FormulaRule(
                        formula=[rule],
                        fill=PatternFill("solid", bgColor=j["fill"].lstrip("#")), font=Font(color=j["font"].lstrip("#"), bold=True)))
            for (r, c, nr, nc) in b["merges"]:
                ws.merge_cells(start_row=r0 + r + 1, start_column=c0 + c + 1, end_row=r0 + r + nr, end_column=c0 + c + nc)
        # 인쇄·PDF 미리보기: 한 장에 맞춤
        ws.sheet_properties.pageSetUpPr.fitToPage = True
        ws.page_setup.fitToWidth = 1
        ws.page_setup.fitToHeight = 1
        ws.page_setup.orientation = "landscape"
        ws.sheet_view.showGridLines = True
        for i, w in enumerate(sh.get("widths", [])):
            ws.column_dimensions[get_column_letter(i + 1)].width = w
    wb.calculation.fullCalcOnLoad = True
    wb.save(dst)


def read(src, dst):
    wb = openpyxl.load_workbook(src, data_only=True)
    out = {ws.title: {c.coordinate: c.value for row in ws.iter_rows() for c in row if c.value is not None} for ws in wb}
    json.dump(out, open(dst, "w", encoding="utf-8"), ensure_ascii=False)


if __name__ == "__main__":
    {"write": write, "read": read}[sys.argv[1]](sys.argv[2], sys.argv[3])
