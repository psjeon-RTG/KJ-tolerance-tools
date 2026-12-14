import { DIRS, datumFeaturePrims, datumTargetPrims, needsRotation, type Dir, type TargetEnd } from "../core/annot";
import {
  defaultDatumSymbol,
  defaultDatumTarget,
  targetSizeText,
  validateDatumSymbol,
  validateDatumTarget,
  type DatumSymbolData,
  type DatumTargetData,
} from "../core/datumSymbol";
import {
  insertDatumSymbol,
  insertDatumTarget,
  loadSelected,
  replaceDatumSymbol,
  replaceDatumTarget,
  rotationSupported,
} from "../ppt/fcfShapes";
import { primsToSvg, primsToSvgString } from "./primSvg";
import { copyImage } from "./imageCopy";
import { $, renderWarnings, run, shared, type SetStatus } from "./shared";

type Kind = "feature" | "target";
let kind: Kind = "feature";
let feature: DatumSymbolData = defaultDatumSymbol();
let target: DatumTargetData = defaultDatumTarget();
let loaded: { kind: Kind; groupId: string } | null = null;
let canRotate = true;

const dirInputs = () => Array.from(document.querySelectorAll<HTMLInputElement>('input[name="dt-dir"]'));
const num = (id: string, fallback: number) => {
  const v = Number($(id).value);
  return Number.isFinite(v) ? v : fallback;
};

function read() {
  const std = $<HTMLSelectElement>("dt-std").value as typeof shared.std;
  if (std !== shared.std) shared.setStd(std);
  kind = $<HTMLSelectElement>("dt-kind").value as Kind;
  const dir = (dirInputs().find((i) => i.checked)?.value ?? (kind === "feature" ? feature.dir : target.dir)) as Dir;
  if (kind === "feature") {
    feature = {
      ...feature,
      std: shared.std,
      letter: $("df-letter").value.trim().toUpperCase(),
      leader: num("df-leader", 14),
      filled: shared.std === "ASME" ? true : $("df-filled").checked,
      dir,
    };
  } else {
    target = {
      ...target,
      std: shared.std,
      sizePrefix: $<HTMLSelectElement>("tg-prefix").value,
      size: $("tg-size").value.trim(),
      label: $("tg-label").value.trim().toUpperCase(),
      leader: num("tg-leader", 32),
      dashed: $<HTMLSelectElement>("tg-dashed").value === "1",
      end: $<HTMLSelectElement>("tg-end").value as TargetEnd,
      dir,
    };
  }
  render();
}

function write() {
  $<HTMLSelectElement>("dt-std").value = shared.std;
  $<HTMLSelectElement>("dt-kind").value = kind;
  $("df-letter").value = feature.letter;
  $("df-leader").value = String(feature.leader);
  $("df-filled").checked = feature.filled;
  $<HTMLSelectElement>("tg-prefix").value = target.sizePrefix;
  $("tg-size").value = target.size;
  $("tg-label").value = target.label;
  $("tg-leader").value = String(target.leader);
  $<HTMLSelectElement>("tg-dashed").value = target.dashed ? "1" : "0";
  $<HTMLSelectElement>("tg-end").value = target.end;
  const dir = kind === "feature" ? feature.dir : target.dir;
  dirInputs().forEach((i) => (i.checked = i.value === dir));
  render();
}

const primsOf = (k: Kind, dir: Dir, f = 13) =>
  k === "feature"
    ? datumFeaturePrims({ ...feature, dir }, f)
    : datumTargetPrims({ sizeText: targetSizeText(target), label: target.label, dir, leader: target.leader, dashed: target.dashed, end: target.end }, f);

function render() {
  $("dt-feature").hidden = kind !== "feature";
  $("dt-target").hidden = kind !== "target";
  $("dt-dir-label").textContent = kind === "feature" ? "삼각형 위치" : "연결선 방향";
  $("df-filled").disabled = shared.std === "ASME";
  if (shared.std === "ASME") $("df-filled").checked = true;
  // 회전 미지원 PC에서는 회전이 필요한 방향을 잠금
  for (const i of dirInputs()) {
    const off = !canRotate && primsOf(kind, i.value as Dir).some(needsRotation);
    i.disabled = off;
    i.parentElement!.classList.toggle("off", off);
  }
  const dir = kind === "feature" ? feature.dir : target.dir;
  $("datum-preview").replaceChildren(primsToSvg(primsOf(kind, dir), 13));
  const w = kind === "feature" ? validateDatumSymbol({ ...feature, std: shared.std }) : validateDatumTarget({ ...target, std: shared.std });
  if (!canRotate && primsOf(kind, dir).some(needsRotation)) w.push("이 방향은 도형 회전(PowerPointApi 1.10)이 필요해 이 PC에서는 삽입할 수 없습니다.");
  renderWarnings("datum-warnings", w);
}

function setLoaded(l: typeof loaded) {
  loaded = l;
  $("datum-loaded").hidden = !l;
  $("datum-loaded").textContent = l ? `불러온 ${l.kind === "feature" ? "데이텀 형체" : "데이텀 타겟"} 기호를 수정 중입니다.` : "";
  $<HTMLButtonElement>("datum-apply").hidden = !l;
  $<HTMLSelectElement>("dt-kind").disabled = !!l;
}

function openTab() {
  document.querySelector<HTMLButtonElement>('.tabs button[data-tab="datum"]')?.click();
}

export function showLoadedDatum(groupId: string, d: DatumSymbolData) {
  kind = "feature";
  feature = d;
  write();
  setLoaded({ kind, groupId });
  openTab();
}

export function showLoadedTarget(groupId: string, d: DatumTargetData) {
  kind = "target";
  target = d;
  write();
  setLoaded({ kind, groupId });
  openTab();
}

export function initDatumPanel(setStatus: SetStatus, officeReady: boolean) {
  canRotate = officeReady ? rotationSupported() : true;
  if (!DIRS.length) return;
  write();
  document.querySelectorAll<HTMLElement>("#tab-datum input, #tab-datum select").forEach((x) => {
    x.addEventListener("input", read);
    x.addEventListener("change", read);
  });
  $("dt-kind").addEventListener("change", write);
  // 규격이 바뀌었을 수 있으니 탭을 열 때 다시 그림
  document.querySelector('.tabs button[data-tab="datum"]')?.addEventListener("click", () => {
    $<HTMLSelectElement>("dt-std").value = shared.std;
    read();
  });
  $("datum-copy").addEventListener("click", () =>
    run("#tab-datum", setStatus, async () => {
      read();
      const f = shared.style.fontSize;
      const r = await copyImage(primsToSvgString(primsOf(kind, kind === "feature" ? feature.dir : target.dir, f), f, shared.style.font), $("datum-copy-fallback"));
      return r === "copied" ? "데이텀 기호 그림을 복사했습니다. 붙여 넣을 곳에서 Ctrl+V 하세요." : "아래 그림을 오른쪽 클릭해 복사하세요.";
    }),
  );
  if (!officeReady) return;
  for (const id of ["datum-insert", "datum-load", "datum-apply"]) $<HTMLButtonElement>(id).disabled = false;

  $("datum-insert").addEventListener("click", () =>
    run("#tab-datum", setStatus, async () => {
      read();
      if (kind === "feature") {
        await insertDatumSymbol(feature, shared.style);
        return `데이텀 형체 기호 ${feature.letter}를 삽입했습니다.`;
      }
      await insertDatumTarget(target, shared.style);
      return `데이텀 타겟 ${target.label}을 삽입했습니다.`;
    }),
  );
  $("datum-load").addEventListener("click", () =>
    run("#tab-datum", setStatus, async () => {
      const r = await loadSelected();
      if (r?.kind === "datum") showLoadedDatum(r.groupId, r.data);
      else if (r?.kind === "target") showLoadedTarget(r.groupId, r.data);
      else throw new Error("Studio로 만든 데이텀 기호를 선택한 뒤 누르세요.");
      return "불러왔습니다. 고친 뒤 [선택한 기호에 적용]을 누르세요.";
    }),
  );
  $("datum-apply").addEventListener("click", () =>
    run("#tab-datum", setStatus, async () => {
      if (!loaded) throw new Error("먼저 기호를 불러오세요.");
      read();
      if (loaded.kind === "feature") await replaceDatumSymbol(loaded.groupId, feature, shared.style);
      else await replaceDatumTarget(loaded.groupId, target, shared.style);
      setLoaded(null);
      return "같은 위치에 교체했습니다.";
    }),
  );
}
