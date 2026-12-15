/** 계산 도구 공통 틀: 입력 → 결과 표(라벨·값) → 선택한 셀에 쓰기 */
import type { SizeTol } from "../core/material";
import type { Block, Origin } from "../core/sheetBlock";
import { writeBlock } from "./sheetWrite";

export type Row = [string, string | number];
export interface ToolResult {
  headline: string;
  rows: Row[];
  /** ok: 일반, good: 합격·헐거움 등, bad: 불합격·간섭 */
  tone?: "ok" | "good" | "bad";
}

const h = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...kids: (Node | string)[]) => {
  const e = document.createElement(tag);
  Object.assign(e, props);
  e.append(...kids);
  return e;
};

export function field(label: string, id: string, value: string, extra: Record<string, unknown> = {}) {
  return h("label", { className: "field" }, label, h("input", { id, value, inputmode: "decimal", ...extra }));
}

export function select(label: string, id: string, options: [string, string][]) {
  const s = h("select", { id });
  for (const [v, t] of options) s.append(new Option(t, v));
  return h("label", { className: "field" }, label, s);
}

export const row = (...kids: Node[]) => h("div", { className: "row" }, ...kids);

/** 크기·공차 입력(양측 ± / 상·하 편차) */
export function sizeTolInput(prefix: string, label: string, nominal: string, t: string) {
  const mode = h("select", { id: `${prefix}-mode` });
  mode.append(new Option("양측(±)", "sym"), new Option("상·하 편차", "asym"));
  const wrap = h("div", {},
    row(field(label, `${prefix}-nom`, nominal), h("label", { className: "field narrow" }, "공차 방식", mode)),
    row(field("± 공차", `${prefix}-t`, t), field("위 편차(+)", `${prefix}-up`, t), field("아래 편차(−)", `${prefix}-lo`, "-" + t)),
  );
  const sync = () => {
    const asym = mode.value === "asym";
    (document.getElementById(`${prefix}-t`)!.parentElement as HTMLElement).hidden = asym;
    (document.getElementById(`${prefix}-up`)!.parentElement as HTMLElement).hidden = !asym;
    (document.getElementById(`${prefix}-lo`)!.parentElement as HTMLElement).hidden = !asym;
  };
  mode.addEventListener("change", sync);
  queueMicrotask(sync);
  return wrap;
}

export const num = (id: string) => {
  const v = (document.getElementById(id) as HTMLInputElement).value.replace(/[Øø±\s]/g, "").replace("−", "-");
  return v === "" ? NaN : Number(v);
};
export const val = (id: string) => (document.getElementById(id) as HTMLInputElement | HTMLSelectElement).value;

export function readSizeTol(prefix: string): SizeTol {
  const nominal = num(`${prefix}-nom`);
  if (val(`${prefix}-mode`) === "asym") return { nominal, upper: num(`${prefix}-up`), lower: num(`${prefix}-lo`) };
  const t = Math.abs(num(`${prefix}-t`));
  return { nominal, upper: t, lower: -t };
}

export const fmt = (v: number, digits = 4) => {
  const s = String(Math.round(v * 10 ** digits) / 10 ** digits);
  return v > 0 ? s : s.replace("-", "−");
};
export const signed = (v: number, digits = 4) => (v > 0 ? "+" : "") + fmt(v, digits);

export interface Tool {
  id: string;
  /** 섹션 제목 */
  title: string;
  build(): Node[];
  compute(): ToolResult;
  /** 작업창 입력값으로 채운 시트 블록 */
  block?: (o: Origin) => Block;
  note?: string;
}

/** 도구를 섹션에 붙이고 입력 때마다 다시 계산 */
export function mountTool(container: HTMLElement, tool: Tool, setStatus: (m: string, k?: "ok" | "err") => void) {
  const out = h("div", { className: "tool-out" });
  const btn = h("button", { className: "primary", textContent: "선택한 셀에 계산 블록 만들기" });
  const sec = h("div", { className: "tool", id: `tool-${tool.id}` }, h("h2", { textContent: tool.title }), ...tool.build(), out, btn);
  if (tool.note) sec.append(h("p", { className: "muted", textContent: tool.note }));
  container.append(sec);
  let last: ToolResult | null = null;
  const render = () => {
    try {
      last = tool.compute();
      out.replaceChildren(
        h("div", { className: "summary " + (last.tone === "bad" ? "bad" : last.tone === "good" ? "good" : "ok"), textContent: last.headline }),
        h("table", { className: "grid kv" }, ...last.rows.map(([k, v]) => h("tr", {}, h("th", { textContent: k }), h("td", { textContent: String(v) })))),
      );
    } catch (e) {
      last = null;
      out.replaceChildren(h("div", { className: "summary err", textContent: e instanceof Error ? e.message : String(e) }));
    }
  };
  sec.addEventListener("input", render);
  sec.addEventListener("change", render);
  btn.addEventListener("click", async () => {
    if (!last) return setStatus("입력을 먼저 확인하세요.", "err");
    try {
      await writeBlock((o) => tool.block!(o), { next: "below" });
      setStatus(`${tool.title} 블록을 만들었습니다. 노란 칸을 고치면 수식으로 다시 계산됩니다.`, "ok");
    } catch (e) {
      setStatus("오류: " + (e instanceof Error ? e.message : String(e)), "err");
    }
  });
  queueMicrotask(render);
}
