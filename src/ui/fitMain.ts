import "./style.css";
import { applyTheme } from "./officeTheme";
import { FIT_NAME, fit, limits } from "../core/iso286";
import { initTools } from "./fitTools";
import { stackTemplate } from "../core/stack";
import { computeBatch, fitReport, HEADERS, type Cell } from "../core/fitBatch";

const $ = <T extends HTMLElement = HTMLInputElement>(id: string) => document.getElementById(id) as T;

function setStatus(msg: string, kind?: "ok" | "err") {
  const e = $("status");
  e.textContent = msg;
  e.className = "status" + (kind ? " " + kind : "");
}

const PRESETS: [string, string][] = [
  ["H7/g6", "헐거움 · 정밀 미끄럼"],
  ["H7/h6", "헐거움 · 위치 결정"],
  ["H7/js6", "중간"],
  ["H7/k6", "중간 · 위치 결정"],
  ["H7/n6", "중간 · 강한"],
  ["H7/p6", "억지 · 가벼운 압입"],
  ["H7/s6", "억지 · 압입"],
  ["H8/f7", "헐거움 · 회전"],
  ["H9/d9", "헐거움 · 느슨한 회전"],
  ["H11/c11", "헐거움 · 큰 틈새"],
];

function initTabs() {
  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>(".tabs button"));
  for (const btn of buttons)
    btn.addEventListener("click", () => {
      for (const b of buttons) {
        const on = b === btn;
        b.setAttribute("aria-selected", String(on));
        $(`tab-${b.dataset.tab}`).hidden = !on;
      }
    });
}

const fmt = (v: number) => (v > 0 ? "+" : "") + String(v);

function render() {
  const table = $("result");
  const size = Number($("size").value.replace(/[Øø\s]/g, ""));
  try {
    const f = fit(size, `${$("hole").value.trim()}/${$("shaft").value.trim()}`);
    const row = (name: string, d: typeof f.hole) => {
      const lm = limits(d);
      return `<tr><th>${name} ${d.letter}${d.grade}</th><td>${fmt(d.upper)}</td><td>${fmt(d.lower)}</td><td>${lm.max.toFixed(3)}</td><td>${lm.min.toFixed(3)}</td><td>${d.it}</td></tr>`;
    };
    table.innerHTML = `<thead><tr><th></th><th>위 µm</th><th>아래 µm</th><th>최대 mm</th><th>최소 mm</th><th>IT</th></tr></thead><tbody>${row("구멍", f.hole)}${row("축", f.shaft)}</tbody>`;
    const c = (v: number, pos: string, neg: string) => (v >= 0 ? `${pos} ${v}` : `${neg} ${-v}`);
    $("fit-summary").textContent = `${FIT_NAME[f.type]} · ${c(f.maxClearance, "최대 틈새", "최소 죔새")} µm · ${c(f.minClearance, "최소 틈새", "최대 죔새")} µm`;
    $("fit-summary").className = "summary ok";
  } catch (e) {
    table.innerHTML = "";
    $("fit-summary").textContent = e instanceof Error ? e.message : String(e);
    $("fit-summary").className = "summary err";
  }
}

async function guarded(task: () => Promise<string>) {
  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>("button.primary"));
  buttons.forEach((b) => (b.disabled = true));
  try {
    setStatus(await task(), "ok");
  } catch (e) {
    setStatus("오류: " + (e instanceof Error ? e.message : String(e)), "err");
  } finally {
    buttons.forEach((b) => (b.disabled = false));
  }
}

async function writeAt(values: Cell[][], headerRows: number[] = []) {
  await Excel.run(async (ctx) => {
    const sel = ctx.workbook.getSelectedRange();
    const target = sel.getCell(0, 0).getResizedRange(values.length - 1, values[0].length - 1);
    target.values = values as (string | number | boolean)[][];
    for (const r of headerRows) target.getRow(r).format.font.bold = true;
    target.format.autofitColumns();
    await ctx.sync();
  });
}

function initOne() {
  const sel = $<HTMLSelectElement>("preset");
  sel.append(new Option("직접 입력", ""), ...PRESETS.map(([v, d]) => new Option(`${v}  (${d})`, v)));
  sel.addEventListener("change", () => {
    if (!sel.value) return;
    const [h, s] = sel.value.split("/");
    $("hole").value = h;
    $("shaft").value = s;
    render();
  });
  for (const id of ["size", "hole", "shaft"]) $(id).addEventListener("input", () => ((sel.value = ""), render()));
  render();
  $("btn-write").addEventListener("click", () =>
    guarded(async () => {
      const size = Number($("size").value.replace(/[Øø\s]/g, ""));
      await writeAt(fitReport(size, $("hole").value.trim(), $("shaft").value.trim()), [0]);
      return "선택한 셀에 결과 표를 썼습니다.";
    }),
  );
}

function initStack() {
  $("btn-stack").addEventListener("click", () =>
    guarded(async () => {
      const n = Number($("st-n").value), d = Number($("st-d").value);
      const t = stackTemplate(n, d);
      await Excel.run(async (ctx) => {
        const sel = ctx.workbook.getSelectedRange();
        const target = sel.getCell(0, 0).getResizedRange(t.length - 1, t[0].length - 1);
        target.formulasR1C1 = t as (string | number)[][];
        const head = (r: number) => {
          const row = target.getRow(r);
          row.format.font.bold = true;
          row.format.fill.color = "#1F3A5F";
          row.format.font.color = "#FFFFFF";
        };
        head(0);
        head(n + 3);
        target.getRow(n + 1).format.font.bold = true;
        target.getCell(1, 2).getResizedRange(n - 1, 2).format.fill.color = "#FFF8E1";
        target.format.autofitColumns();
        await ctx.sync();
      });
      return `누적공차 표를 만들었습니다(${n}행). 노란 칸에 치수·공차를 입력하세요.`;
    }),
  );
}

function initBatch() {
  $("btn-template").addEventListener("click", () =>
    guarded(async () => {
      await writeAt(
        [["치수(mm)", "구멍", "축", ...HEADERS.fit], [25, "H7", "g6", ...Array(7).fill("")], [40, "H7", "p6", ...Array(7).fill("")]],
        [0],
      );
      return "양식을 만들었습니다. 치수·구멍·축 3열을 선택하고 [선택 영역 일괄 계산]을 누르세요.";
    }),
  );
  $("btn-batch").addEventListener("click", () =>
    guarded(async () => {
      let msg = "";
      await Excel.run(async (ctx) => {
        const sel = ctx.workbook.getSelectedRange();
        sel.load(["values", "rowCount", "columnCount"]);
        await ctx.sync();
        if (sel.rowCount > 5000) throw new Error("한 번에 5,000행까지 계산합니다.");
        const res = computeBatch(sel.values as Cell[][]);
        const out = sel.getOffsetRange(0, sel.columnCount).getResizedRange(0, res.rows[0].length - sel.columnCount);
        out.values = res.rows as (string | number | boolean)[][];
        if (typeof sel.values[0][0] === "string" && Number.isNaN(Number(String(sel.values[0][0]).replace(/[Øø\s]/g, ""))))
          out.getRow(0).format.font.bold = true;
        out.format.autofitColumns();
        await ctx.sync();
        msg = `${sel.rowCount}행 계산 완료` + (res.errors ? ` (오류 ${res.errors}행: 해당 행 메시지 확인)` : ".");
      });
      return msg;
    }),
  );
}

$("version").textContent = `v${__APP_VERSION__}`;
initTabs();
applyTheme();
initOne();
initBatch();
initStack();
initTools((rows) => writeAt(rows.map((r) => [r[0], r[1]]), [0]), setStatus);

Office.onReady((info) => {
  applyTheme();
  const d = Office.context.diagnostics;
  $("env").textContent = [`애드인 버전: ${__APP_VERSION__}`, `Host: ${d?.host ?? "-"}`, `Platform: ${d?.platform ?? "-"}`, `Office 버전: ${d?.version ?? "-"}`].join("\n");
  if (info.host !== Office.HostType.Excel) {
    document.querySelectorAll<HTMLButtonElement>("button.primary").forEach((b) => (b.disabled = true));
    setStatus("엑셀 안에서 열어야 셀에 쓸 수 있습니다. 계산 미리보기는 동작합니다.", "err");
    return;
  }
  setStatus("준비 완료.", "ok");
});
