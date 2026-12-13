/* 광진 GD&T 시험용 애드인: 기하공차 기입틀(FCF)을 편집 가능한 도형으로 삽입 */
"use strict";

const CELL_H = 22;        // 칸 높이(pt)
const SQUARE_W = 22;      // 기호·데이텀 칸 폭(pt)
const FONT = "Segoe UI Symbol";
const FONT_SIZE = 12;

const $ = (id) => document.getElementById(id);

function setStatus(msg, kind) {
  const el = $("status");
  el.textContent = msg;
  el.className = "status" + (kind ? " " + kind : "");
}

function supported(ver) {
  return Office.context.requirements.isSetSupported("PowerPointApi", ver);
}

function showEnv() {
  const d = Office.context.diagnostics || {};
  const sets = ["1.1", "1.2", "1.3", "1.4", "1.5", "1.6", "1.7", "1.8", "1.9"]
    .map((v) => `PowerPointApi ${v}: ${supported(v) ? "O" : "X"}`);
  $("env").textContent = [
    `Host: ${d.host || "-"}`,
    `Platform: ${d.platform || "-"}`,
    `Version: ${d.version || "-"}`,
    ...sets,
  ].join("\n");
}

/** 입력값으로 칸 목록 생성 */
function buildCells() {
  const tol = ($("dia").checked ? "Ø" : "") + $("tol").value.trim() + $("mod").value;
  const cells = [{ text: $("sym").value, w: SQUARE_W }];
  cells.push({ text: tol, w: Math.max(SQUARE_W * 2, tol.length * 8 + 10) });
  ["d1", "d2", "d3"].forEach((id) => {
    const t = $(id).value.trim();
    if (t) cells.push({ text: t, w: Math.max(SQUARE_W, t.length * 8 + 8) });
  });
  return cells;
}

async function insertFcf() {
  if (!supported("1.4")) {
    setStatus("이 PowerPoint는 도형 API(PowerPointApi 1.4)를 지원하지 않습니다.", "err");
    return;
  }
  const cells = buildCells();
  try {
    await PowerPoint.run(async (context) => {
      // 현재 선택한 슬라이드(없으면 첫 슬라이드)
      let slide;
      if (supported("1.5")) {
        const sel = context.presentation.getSelectedSlides();
        sel.load("items");
        await context.sync();
        slide = sel.items[0];
      }
      if (!slide) slide = context.presentation.slides.getItemAt(0);

      let left = 100;
      const top = 100;
      const shapes = [];
      cells.forEach((c, i) => {
        const s = slide.shapes.addGeometricShape(PowerPoint.GeometricShapeType.rectangle, {
          left, top, width: c.w, height: CELL_H,
        });
        s.name = `KJ_FCF_cell${i}`;
        s.fill.setSolidColor("#FFFFFF");
        s.lineFormat.color = "#000000";
        s.lineFormat.weight = 0.75;
        const tf = s.textFrame;
        tf.leftMargin = 0; tf.rightMargin = 0; tf.topMargin = 0; tf.bottomMargin = 0;
        tf.wordWrap = false;
        tf.autoSizeSetting = PowerPoint.ShapeAutoSize.autoSizeNone;
        tf.verticalAlignment = PowerPoint.TextVerticalAlignment.middleCentered;
        tf.textRange.text = c.text;
        tf.textRange.font.name = FONT;
        tf.textRange.font.size = FONT_SIZE;
        tf.textRange.font.color = "#000000";
        tf.textRange.paragraphFormat.horizontalAlignment = PowerPoint.ParagraphHorizontalAlignment.center;
        shapes.push(s);
        left += c.w;
      });
      await context.sync();

      // 그룹화(PowerPointApi 1.8 이상에서만)
      let grouped = false;
      if (supported("1.8")) {
        try {
          const g = slide.shapes.addGroup(shapes);
          g.name = "KJ_FCF";
          await context.sync();
          grouped = true;
        } catch (e) {
          console.warn("그룹화 실패", e);
        }
      }
      setStatus(
        `삽입 완료: ${cells.length}칸` + (grouped ? " (그룹)" : " (그룹 미지원 → 개별 도형)"),
        "ok"
      );
    });
  } catch (e) {
    setStatus("오류: " + (e && e.message ? e.message : e), "err");
  }
}

Office.onReady((info) => {
  showEnv();
  if (info.host !== Office.HostType.PowerPoint) {
    setStatus("PowerPoint 안에서 열어야 동작합니다.", "err");
    return;
  }
  setStatus("준비 완료. 값을 입력하고 [기입틀 삽입]을 누르세요.", "ok");
  const btn = $("insert");
  btn.disabled = false;
  btn.onclick = insertFcf;
});
