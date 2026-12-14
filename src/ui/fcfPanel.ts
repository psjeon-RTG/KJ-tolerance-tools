import {
  cellsOf,
  defaultFcf,
  validate,
  type FcfData,
} from "../core/fcf";
import {
  DATUM_MODIFIERS,
  TOLERANCE_MODIFIERS,
  characteristicsFor,
  findCharacteristic,
  modifiersFor,
  type Standard,
} from "../core/symbols";
import { DEFAULT_STYLE, insertFcf, loadSelectedFcf, replaceFcf, type DrawStyle } from "../ppt/fcfShapes";

const $ = <T extends HTMLElement = HTMLInputElement>(id: string) => document.getElementById(id) as T;
const STYLE_KEY = "kj-fcf-style";

type SetStatus = (msg: string, kind?: "ok" | "err") => void;

let data: FcfData = defaultFcf("ASME");
let loadedGroupId: string | null = null;

function loadStyle(): DrawStyle {
  try {
    const s = JSON.parse(localStorage.getItem(STYLE_KEY) ?? "null");
    if (s && s.fontSize && s.scale) return { ...DEFAULT_STYLE, ...s, scale: { ...DEFAULT_STYLE.scale, ...s.scale } };
  } catch {
    /* 기본값 사용 */
  }
  return structuredClone(DEFAULT_STYLE);
}
let style = loadStyle();

function option(value: string, label: string): HTMLOptionElement {
  const o = document.createElement("option");
  o.value = value;
  o.textContent = label;
  return o;
}

/** 규격에 따라 선택 목록을 다시 만든다. */
function buildChoices() {
  const std = data.std;
  const chars = characteristicsFor(std);
  $<HTMLSelectElement>("characteristic").replaceChildren(...chars.map((c) => option(c.key, `${c.glyph}  ${c.name}`)));
  if (!chars.some((c) => c.key === data.characteristic)) data.characteristic = chars[0].key;

  const mods = modifiersFor(TOLERANCE_MODIFIERS, std);
  data.modifiers = data.modifiers.filter((id) => mods.some((m) => m.id === id));
  $("modifiers").replaceChildren(
    ...mods.map((m) => {
      const l = document.createElement("label");
      l.title = m.name;
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.value = m.id;
      cb.addEventListener("change", readForm);
      l.append(cb, ` ${m.glyph} `);
      const small = document.createElement("span");
      small.className = "muted";
      small.textContent = m.name;
      l.append(small);
      return l;
    }),
  );

  const dmods = modifiersFor(DATUM_MODIFIERS, std);
  for (const id of ["d1m", "d2m", "d3m"]) {
    $<HTMLSelectElement>(id).replaceChildren(
      option("", std === "ASME" ? "RMB" : "없음"),
      ...dmods.map((m) => option(m.id, `${m.glyph} ${/\(([^)]+)\)/.exec(m.name)?.[1] ?? m.name}`)),
    );
  }
}

/** data → 입력칸 */
function writeForm() {
  $<HTMLSelectElement>("standard").value = data.std;
  buildChoices();
  $<HTMLSelectElement>("characteristic").value = data.characteristic;
  $("diameter").checked = data.diameter;
  $("tolerance").value = data.tolerance;
  $("extra").value = data.extra;
  $("modifiers")
    .querySelectorAll<HTMLInputElement>("input")
    .forEach((cb) => (cb.checked = data.modifiers.includes(cb.value)));
  [0, 1, 2].forEach((i) => {
    const d = data.datums[i] ?? { ref: "", modifiers: [] };
    $(`d${i + 1}`).value = d.ref;
    $<HTMLSelectElement>(`d${i + 1}m`).value = d.modifiers[0] ?? "";
  });
  $("font-size").value = String(style.fontSize);
  $("symbol-scale").value = String(Math.round(style.scale.symbol * 100));
  $("circled-scale").value = String(Math.round(style.scale.circled * 100));
  render();
}

/** 입력칸 → data */
function readForm() {
  const std = $<HTMLSelectElement>("standard").value as Standard;
  if (std !== data.std) {
    data.std = std;
    writeForm();
    return;
  }
  data.characteristic = $<HTMLSelectElement>("characteristic").value;
  data.diameter = $("diameter").checked;
  data.tolerance = $("tolerance").value.trim();
  data.extra = $("extra").value.trim();
  data.modifiers = Array.from($("modifiers").querySelectorAll<HTMLInputElement>("input:checked")).map((c) => c.value);
  data.datums = [1, 2, 3].map((i) => {
    const m = $<HTMLSelectElement>(`d${i}m`).value;
    return { ref: $(`d${i}`).value.trim().toUpperCase(), modifiers: m ? [m] : [] };
  });

  const num = (id: string, min: number, max: number, fallback: number) => {
    const v = Number($(id).value);
    return Number.isFinite(v) && v >= min && v <= max ? v : fallback;
  };
  style = {
    ...style,
    fontSize: num("font-size", 6, 48, DEFAULT_STYLE.fontSize),
    scale: {
      symbol: num("symbol-scale", 80, 250, DEFAULT_STYLE.scale.symbol * 100) / 100,
      circled: num("circled-scale", 80, 250, DEFAULT_STYLE.scale.circled * 100) / 100,
    },
  };
  localStorage.setItem(STYLE_KEY, JSON.stringify(style));
  render();
}

function render() {
  const frame = document.createElement("div");
  frame.className = "frame";
  for (const cell of cellsOf(data, style.scale)) {
    const el = document.createElement("div");
    el.className = "cell";
    for (const r of cell.runs) {
      const span = document.createElement("span");
      span.textContent = r.text;
      if (r.scale !== 1) span.style.fontSize = `${Math.round(13 * r.scale)}px`;
      el.appendChild(span);
    }
    frame.appendChild(el);
  }
  $("preview").replaceChildren(frame);
  $("warnings").replaceChildren(
    ...validate(data).map((w) => {
      const li = document.createElement("li");
      li.textContent = w;
      return li;
    }),
  );
}

function setLoaded(groupId: string | null, note = "") {
  loadedGroupId = groupId;
  const box = $<HTMLDivElement>("loaded");
  box.hidden = !groupId;
  box.textContent = groupId ? `불러온 기입틀을 수정 중입니다. ${note}` : "";
  $<HTMLButtonElement>("btn-apply").hidden = !groupId;
  $<HTMLButtonElement>("btn-new").hidden = !groupId;
}

async function run(setStatus: SetStatus, task: () => Promise<string>) {
  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>("#tab-fcf button"));
  buttons.forEach((b) => (b.disabled = true));
  try {
    setStatus(await task(), "ok");
  } catch (e) {
    setStatus("오류: " + (e instanceof Error ? e.message : String(e)), "err");
  } finally {
    buttons.forEach((b) => (b.disabled = false));
  }
}

const ROLE_NAME: Record<string, string> = { sym: "기호", tol: "공차", d1: "1차 데이텀", d2: "2차 데이텀", d3: "3차 데이텀" };

/** 작업창 기입틀 탭 초기화. officeReady=false 면 버튼을 잠가 둔다. */
export function initFcfPanel(setStatus: SetStatus, officeReady: boolean) {
  writeForm();
  document.querySelectorAll<HTMLElement>("#tab-fcf input, #tab-fcf select").forEach((el) => {
    el.addEventListener("input", readForm);
    el.addEventListener("change", readForm);
  });
  if (!officeReady) return;

  $<HTMLButtonElement>("btn-insert").disabled = false;
  $<HTMLButtonElement>("btn-load").disabled = false;

  $("btn-insert").addEventListener("click", () =>
    run(setStatus, async () => {
      await insertFcf(data, style);
      return "기입틀을 삽입했습니다. 계속 누르면 겹치지 않게 아래에 추가됩니다.";
    }),
  );

  $("btn-load").addEventListener("click", () =>
    run(setStatus, async () => {
      const r = await loadSelectedFcf();
      if (!r) throw new Error("광진 도구로 만든 기입틀을 선택한 뒤 누르세요.");
      data = r.data;
      writeForm();
      const note = r.fallbackRoles.length
        ? `슬라이드 글자를 해석하지 못한 칸(${r.fallbackRoles.map((x) => ROLE_NAME[x]).join(", ")})은 저장값을 사용했습니다.`
        : "";
      setLoaded(r.groupId, note);
      return "불러왔습니다. 고친 뒤 [선택한 기입틀에 적용]을 누르세요.";
    }),
  );

  $("btn-apply").addEventListener("click", () =>
    run(setStatus, async () => {
      if (!loadedGroupId) throw new Error("먼저 기입틀을 불러오세요.");
      await replaceFcf(loadedGroupId, data, style);
      setLoaded(null);
      return `같은 위치에 교체했습니다: ${findCharacteristic(data.characteristic)?.name ?? ""}`;
    }),
  );

  $("btn-new").addEventListener("click", () => {
    setLoaded(null);
    setStatus("새 기입틀 작성 모드입니다.", "ok");
  });
}
