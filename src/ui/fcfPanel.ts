import {
  MAX_FCF_ROWS,
  SIZE_PREFIXES,
  defaultFcf,
  frameRows,
  newLowerRow,
  validate,
  type FcfData,
  type FcfRow,
  type FcfStructure,
  type SizeTolType,
} from "../core/fcf";
import { layoutFcf } from "../core/layout";
import {
  DATUM_MODIFIERS,
  TOLERANCE_MODIFIERS,
  characteristicsFor,
  findCharacteristic,
  modifiersFor,
  type Standard,
} from "../core/symbols";
import { DEFAULT_STYLE, insertFcf, loadSelected, replaceFcf } from "../ppt/fcfShapes";
import { $, el, option, renderWarnings, run, shared, type SetStatus } from "./shared";
import { showLoadedDatum, showLoadedTarget } from "./datumPanel";
import { fcfToSvg } from "../core/fcfSvg";
import { copyImage } from "./imageCopy";

let data: FcfData = defaultFcf(shared.std);
let loadedGroupId: string | null = null;

/** 한 행 입력칸 묶음(모든 행 공통) */
class RowForm {
  constructor(private root: HTMLElement, private n: number) {}
  private q = <T extends HTMLElement = HTMLInputElement>(name: string) => this.root.querySelector(`[data-f="${name}"]`) as T;

  build(std: Standard, showChar: boolean, onChange: () => void) {
    const id = (s: string) => `r${this.n}-${s}`;
    const charSel = el("select", { id: id("char") });
    charSel.dataset.f = "char";
    charSel.append(...characteristicsFor(std).map((c) => option(c.key, `${c.glyph}  ${c.name}`)));
    const dia = el("input", { type: "checkbox" });
    dia.dataset.f = "dia";
    const tol = el("input", { inputMode: "decimal" });
    tol.dataset.f = "tol";
    const extra = el("input", { placeholder: "예: 돌출 높이" });
    extra.dataset.f = "extra";
    const chips = el("div", { className: "chips" });
    chips.dataset.f = "mods";
    for (const m of modifiersFor(TOLERANCE_MODIFIERS, std)) {
      const cb = el("input", { type: "checkbox", value: m.id });
      chips.append(el("label", { title: m.name }, cb, ` ${m.glyph} `, el("span", { className: "muted", textContent: m.name })));
    }
    const datums = el("div", { className: "row datums" });
    const dmods = modifiersFor(DATUM_MODIFIERS, std);
    for (let i = 1; i <= 3; i++) {
      const inp = el("input", { maxLength: 7 });
      inp.dataset.f = `d${i}`;
      const sel = el("select");
      sel.dataset.f = `d${i}m`;
      sel.append(option("", std === "ASME" ? "RMB" : "없음"), ...dmods.map((m) => option(m.id, `${m.glyph} ${/\(([^)]+)\)/.exec(m.name)?.[1] ?? m.name}`)));
      datums.append(el("label", { className: "field" }, `${i}차 데이텀`, inp, sel));
    }
    const charLabel = el("label", { className: "field" }, "기하특성", charSel);
    charLabel.hidden = !showChar;
    this.root.replaceChildren(
      el("legend", { textContent: `${this.n}행` }),
      charLabel,
      el("div", { className: "row" },
        el("label", { className: "chk" }, dia, " Ø"),
        el("label", { className: "field" }, "공차값", tol),
        el("label", { className: "field" }, "추가 글자", extra)),
      el("div", { className: "field" }, "공차 수정기호", chips),
      datums,
    );
    this.root.querySelectorAll("input, select").forEach((x) => {
      x.addEventListener("input", onChange);
      x.addEventListener("change", onChange);
    });
  }

  write(row: FcfRow) {
    this.q<HTMLSelectElement>("char").value = row.characteristic;
    this.q("dia").checked = row.diameter;
    this.q("tol").value = row.tolerance;
    this.q("extra").value = row.extra;
    this.q("mods").querySelectorAll<HTMLInputElement>("input").forEach((cb) => (cb.checked = row.modifiers.includes(cb.value)));
    [1, 2, 3].forEach((i) => {
      const d = row.datums[i - 1] ?? { ref: "", modifiers: [] };
      this.q(`d${i}`).value = d.ref;
      this.q<HTMLSelectElement>(`d${i}m`).value = d.modifiers[0] ?? "";
    });
  }

  read(row: FcfRow) {
    row.characteristic = this.q<HTMLSelectElement>("char").value || row.characteristic;
    row.diameter = this.q("dia").checked;
    row.tolerance = this.q("tol").value.trim();
    row.extra = this.q("extra").value.trim();
    row.modifiers = Array.from(this.q("mods").querySelectorAll<HTMLInputElement>("input:checked")).map((c) => c.value);
    row.datums = [1, 2, 3].map((i) => {
      const m = this.q<HTMLSelectElement>(`d${i}m`).value;
      return { ref: this.q(`d${i}`).value.trim().toUpperCase(), modifiers: m ? [m] : [] };
    });
  }
}

const row1 = new RowForm($("row1"), 1);
let lowerForms: RowForm[] = [];

/** 아래 행(2행~) 목록: data.row2 + data.more */
const lowerRows = (): FcfRow[] => (data.structure === "single" ? [] : [data.row2, ...data.more]);

function rebuild() {
  const std = data.std;
  const allowed = characteristicsFor(std).map((c) => c.key);
  const okMods = modifiersFor(TOLERANCE_MODIFIERS, std).map((m) => m.id);
  for (const r of [data, data.row2, ...data.more]) {
    if (!allowed.includes(r.characteristic)) r.characteristic = allowed[0];
    r.modifiers = r.modifiers.filter((m) => okMods.includes(m));
  }
  row1.build(std, true, readForm);
  const box = $("lower-rows");
  box.replaceChildren();
  lowerForms = lowerRows().map((_, i) => {
    const fs = el("fieldset", { className: "rowform" });
    box.append(fs);
    const f = new RowForm(fs, i + 2);
    f.build(std, data.structure === "twoSingle", readForm);
    return f;
  });
  const n = frameRows(data).length;
  $("row-btns").hidden = data.structure === "single";
  $<HTMLButtonElement>("btn-row-add").disabled = n >= MAX_FCF_ROWS;
  $<HTMLButtonElement>("btn-row-del").disabled = n <= 2;
  $("row-count").textContent = `${n}행 / 최대 ${MAX_FCF_ROWS}행`;
}

function readRows() {
  row1.read(data);
  lowerRows().forEach((r, i) => lowerForms[i]?.read(r));
}

/** data → 입력칸 */
function writeForm() {
  $<HTMLSelectElement>("standard").value = data.std;
  $<HTMLSelectElement>("structure").value = data.structure;
  shared.setStd(data.std);
  rebuild();
  row1.write(data);
  lowerRows().forEach((r, i) => lowerForms[i].write(r));
  $("size-on").checked = data.size.enabled;
  $<HTMLSelectElement>("size-prefix").value = data.size.prefix;
  $("size-nominal").value = data.size.nominal;
  $<HTMLSelectElement>("size-toltype").value = data.size.tolType;
  $("size-tol").value = data.size.tol;
  $("size-upper").value = data.size.upper;
  $("size-lower").value = data.size.lower;
  $("note-front").value = data.notes.front;
  $("note-back").value = data.notes.back;
  $("note-right").value = data.notes.right;
  $("note-bottom").value = data.notes.bottom;
  if (data.size.enabled || Object.values(data.notes).some((v) => v.trim())) $<HTMLDetailsElement>("extras").open = true;
  $("font-size").value = String(shared.style.fontSize);
  $("symbol-scale").value = String(Math.round(shared.style.scale.symbol * 100));
  $("circled-scale").value = String(Math.round(shared.style.scale.circled * 100));
  render();
}

/** 입력칸 → data */
function readForm() {
  const std = $<HTMLSelectElement>("standard").value as Standard;
  const structure = $<HTMLSelectElement>("structure").value as FcfStructure;
  if (std !== data.std || structure !== data.structure) {
    readRows();
    data.std = std;
    data.structure = structure;
    writeForm();
    return;
  }
  readRows();
  if (data.structure === "composite") for (const r of lowerRows()) r.characteristic = data.characteristic;
  data.size = {
    enabled: $("size-on").checked,
    prefix: $<HTMLSelectElement>("size-prefix").value,
    nominal: $("size-nominal").value.trim(),
    tolType: $<HTMLSelectElement>("size-toltype").value as SizeTolType,
    tol: $("size-tol").value.trim(),
    upper: $("size-upper").value.trim(),
    lower: $("size-lower").value.trim(),
  };
  data.notes = {
    front: $("note-front").value.trim().toUpperCase(),
    back: $("note-back").value.trim(),
    right: $("note-right").value.trim(),
    bottom: $("note-bottom").value.trim(),
  };

  const num = (id: string, min: number, max: number, fallback: number) => {
    const v = Number($(id).value);
    return Number.isFinite(v) && v >= min && v <= max ? v : fallback;
  };
  shared.style = {
    ...shared.style,
    fontSize: num("font-size", 6, 48, DEFAULT_STYLE.fontSize),
    scale: {
      symbol: num("symbol-scale", 80, 250, DEFAULT_STYLE.scale.symbol * 100) / 100,
      circled: num("circled-scale", 80, 250, DEFAULT_STYLE.scale.circled * 100) / 100,
    },
  };
  shared.saveStyle();
  render();
}

/** 실제 도형 배치를 그대로 축소해 미리보기 */
function render() {
  $("size-sym-row").hidden = data.size.tolType !== "sym";
  $("size-dev-row").hidden = data.size.tolType !== "dev";
  const f = 13;
  const { items, width, height } = layoutFcf(data, f, shared.style.scale);
  const canvas = el("div", { className: "canvas" });
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  for (const it of items) {
    const box = el("div", { className: it.kind === "cell" ? "pcell" : "ptext" });
    Object.assign(box.style, { left: `${it.left}px`, top: `${it.top}px`, width: `${it.width}px`, height: `${it.height}px`, fontSize: `${f}px` });
    for (const r of it.cell.runs) {
      const span = el("span", { textContent: r.text });
      if (r.scale !== 1) span.style.fontSize = `${Math.round(f * r.scale)}px`;
      box.append(span);
    }
    canvas.append(box);
  }
  const avail = $("preview").clientWidth - 20;
  if (avail > 0 && width > avail) canvas.style.zoom = String(avail / width);
  $("preview").replaceChildren(canvas);
  renderWarnings("warnings", validate(data));
}

function setLoaded(groupId: string | null, note = "") {
  loadedGroupId = groupId;
  const box = $<HTMLDivElement>("loaded");
  box.hidden = !groupId;
  box.textContent = groupId ? `불러온 FCF를 수정 중입니다. ${note}` : "";
  $<HTMLButtonElement>("btn-apply").hidden = !groupId;
  $<HTMLButtonElement>("btn-new").hidden = !groupId;
}

const ROLE_NAME: Record<string, string> = {
  sym: "1행 기호", tol: "1행 공차", d1: "1행 1차 데이텀", d2: "1행 2차 데이텀", d3: "1행 3차 데이텀",
  sym2: "2행 기호", tol2: "2행 공차", e1: "2행 1차 데이텀", e2: "2행 2차 데이텀", e3: "2행 3차 데이텀",
};
const roleName = (r: string) => {
  if (ROLE_NAME[r]) return ROLE_NAME[r];
  const m = /^(sym|tol)(\d+)$/.exec(r) ?? /^r(\d+)d(\d)$/.exec(r);
  if (!m) return r;
  return m[1] === "sym" ? `${m[2]}행 기호` : m[1] === "tol" ? `${m[2]}행 공차` : `${m[1]}행 ${m[2]}차 데이텀`;
};

/** 작업창 기입틀 탭 초기화. officeReady=false 면 버튼을 잠가 둔다. */
export function initFcfPanel(setStatus: SetStatus, officeReady: boolean) {
  $<HTMLSelectElement>("size-prefix").replaceChildren(...SIZE_PREFIXES.map((p) => option(p, p || "(없음)")));
  writeForm();
  document.querySelectorAll<HTMLElement>("#tab-fcf > .row input, #tab-fcf > .row select, #extras input, #extras select, #tab-fcf details input").forEach((x) => {
    x.addEventListener("input", readForm);
    x.addEventListener("change", readForm);
  });
  $("btn-row-add").addEventListener("click", () => {
    readRows();
    if (frameRows(data).length >= MAX_FCF_ROWS) return;
    const rows = lowerRows();
    data.more.push(newLowerRow(rows[rows.length - 1]));
    writeForm();
  });
  $("btn-row-del").addEventListener("click", () => {
    readRows();
    if (data.more.length) data.more.pop();
    writeForm();
  });
  // 이미지 복사는 PowerPoint 밖(미리보기)에서도 동작
  $("btn-copy").addEventListener("click", () =>
    run("#tab-fcf", setStatus, async () => {
      readForm();
      const r = await copyImage(fcfToSvg(data, shared.style.fontSize, shared.style.scale, shared.style.font), $("copy-fallback"));
      return r === "copied" ? "FCF 그림을 복사했습니다. 붙여 넣을 곳에서 Ctrl+V 하세요." : "아래 그림을 오른쪽 클릭해 복사하세요.";
    }),
  );
  // 데이텀 탭에서 규격을 바꿨으면 FCF에도 반영
  document.querySelector('.tabs button[data-tab="fcf"]')?.addEventListener("click", () => {
    if (shared.std === data.std) return;
    $<HTMLSelectElement>("standard").value = shared.std;
    readForm();
  });
  if (!officeReady) return;

  $<HTMLButtonElement>("btn-insert").disabled = false;
  $<HTMLButtonElement>("btn-load").disabled = false;
  // [적용]은 불러온 뒤에만 보이지만, run()이 이전 잠금 상태를 복원하므로 미리 풀어 둔다
  $<HTMLButtonElement>("btn-apply").disabled = false;

  $("btn-insert").addEventListener("click", () =>
    run("#tab-fcf", setStatus, async () => {
      await insertFcf(data, shared.style);
      return "FCF를 삽입했습니다. 계속 누르면 겹치지 않게 아래에 추가됩니다.";
    }),
  );

  $("btn-load").addEventListener("click", () =>
    run("#tab-fcf", setStatus, async () => {
      const r = await loadSelected();
      if (!r) throw new Error("Studio로 만든 FCF나 데이텀 기호를 선택한 뒤 누르세요.");
      if (r.kind === "datum") {
        showLoadedDatum(r.groupId, r.data);
        return "데이텀 형체 기호를 불러왔습니다([데이텀] 탭).";
      }
      if (r.kind === "target") {
        showLoadedTarget(r.groupId, r.data);
        return "데이텀 타겟 기호를 불러왔습니다([데이텀] 탭).";
      }
      data = r.data;
      writeForm();
      const note = r.fallbackRoles.length
        ? `슬라이드 글자를 해석하지 못한 칸(${r.fallbackRoles.map(roleName).join(", ")})은 저장값을 사용했습니다.`
        : "";
      setLoaded(r.groupId, note);
      return "불러왔습니다. 고친 뒤 [선택한 FCF에 적용]을 누르세요.";
    }),
  );

  $("btn-apply").addEventListener("click", () =>
    run("#tab-fcf", setStatus, async () => {
      if (!loadedGroupId) throw new Error("먼저 FCF를 불러오세요.");
      await replaceFcf(loadedGroupId, data, shared.style);
      setLoaded(null);
      return `같은 위치에 교체했습니다: ${findCharacteristic(data.characteristic)?.name ?? ""}`;
    }),
  );

  $("btn-new").addEventListener("click", () => {
    setLoaded(null);
    setStatus("새 FCF 작성 모드입니다.", "ok");
  });
}

/** 다른 탭에서 기입틀을 불러왔을 때 */
export function showLoadedFcf(groupId: string, d: FcfData, note: string) {
  data = d;
  writeForm();
  setLoaded(groupId, note);
  document.querySelector<HTMLButtonElement>('.tabs button[data-tab="fcf"]')?.click();
}
