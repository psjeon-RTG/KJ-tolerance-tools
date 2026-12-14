import { defaultDatumSymbol, validateDatumSymbol, type DatumSymbolData } from "../core/datumSymbol";
import { layoutDatumSymbol } from "../core/layout";
import { insertDatumSymbol, loadSelected, replaceDatumSymbol } from "../ppt/fcfShapes";
import { $, renderWarnings, run, shared, type SetStatus } from "./shared";

let data: DatumSymbolData = defaultDatumSymbol();
let loadedGroupId: string | null = null;

function read() {
  data = { ...data, std: shared.std, letter: $("datum-letter").value.trim().toUpperCase(), filled: shared.std === "ASME" ? true : $("datum-filled").checked };
  render();
}

function write() {
  $("datum-letter").value = data.letter;
  $("datum-filled").checked = data.filled;
  render();
}

function render() {
  $("datum-filled").disabled = shared.std === "ASME";
  if (shared.std === "ASME") $("datum-filled").checked = true;
  const f = 13;
  const L = layoutDatumSymbol(f);
  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("width", String(L.width + 2));
  svg.setAttribute("height", String(L.height + 2));
  svg.setAttribute("viewBox", `-1 -1 ${L.width + 2} ${L.height + 2}`);
  const t = L.triangle;
  svg.innerHTML =
    `<rect x="${L.box.left}" y="${L.box.top}" width="${L.box.width}" height="${L.box.height}" fill="#fff" stroke="#000"/>` +
    `<text x="${L.box.left + L.box.width / 2}" y="${L.box.top + L.box.height / 2}" font-size="${f}" text-anchor="middle" dominant-baseline="central" font-family="Segoe UI, sans-serif">${data.letter.replace(/[<&]/g, "")}</text>` +
    `<line x1="${L.line.x}" y1="${L.line.y1}" x2="${L.line.x}" y2="${L.line.y2}" stroke="#000"/>` +
    `<polygon points="${t.left + t.width / 2},${t.top} ${t.left},${t.top + t.height} ${t.left + t.width},${t.top + t.height}" fill="${data.filled ? "#000" : "#fff"}" stroke="#000"/>`;
  $("datum-preview").replaceChildren(svg);
  renderWarnings("datum-warnings", validateDatumSymbol({ ...data, std: shared.std }));
}

function setLoaded(groupId: string | null) {
  loadedGroupId = groupId;
  $("datum-loaded").hidden = !groupId;
  $("datum-loaded").textContent = groupId ? "불러온 데이텀 기호를 수정 중입니다." : "";
  $<HTMLButtonElement>("datum-apply").hidden = !groupId;
}

export function showLoadedDatum(groupId: string, d: DatumSymbolData) {
  data = d;
  write();
  setLoaded(groupId);
  document.querySelector<HTMLButtonElement>('.tabs button[data-tab="datum"]')?.click();
}

export function initDatumPanel(setStatus: SetStatus, officeReady: boolean) {
  write();
  for (const id of ["datum-letter", "datum-filled"]) {
    $(id).addEventListener("input", read);
    $(id).addEventListener("change", read);
  }
  // 규격이 바뀌었을 수 있으니 탭을 열 때 다시 그림
  document.querySelector('.tabs button[data-tab="datum"]')?.addEventListener("click", read);
  if (!officeReady) return;
  for (const id of ["datum-insert", "datum-load"]) $<HTMLButtonElement>(id).disabled = false;

  $("datum-insert").addEventListener("click", () =>
    run("#tab-datum", setStatus, async () => {
      read();
      await insertDatumSymbol(data, shared.style);
      return `데이텀 기호 ${data.letter}를 삽입했습니다.`;
    }),
  );
  $("datum-load").addEventListener("click", () =>
    run("#tab-datum", setStatus, async () => {
      const r = await loadSelected();
      if (!r || r.kind !== "datum") throw new Error("광진 도구로 만든 데이텀 기호를 선택한 뒤 누르세요.");
      showLoadedDatum(r.groupId, r.data);
      return "불러왔습니다. 고친 뒤 [선택한 기호에 적용]을 누르세요.";
    }),
  );
  $("datum-apply").addEventListener("click", () =>
    run("#tab-datum", setStatus, async () => {
      if (!loadedGroupId) throw new Error("먼저 데이텀 기호를 불러오세요.");
      read();
      await replaceDatumSymbol(loadedGroupId, data, shared.style);
      setLoaded(null);
      return "같은 위치에 교체했습니다.";
    }),
  );
}
